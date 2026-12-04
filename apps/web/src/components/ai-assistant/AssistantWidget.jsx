import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api, sendAssistantMessage } from '../../services/api';

const fieldLabels = {
  crop: 'Crop',
  quantity: 'Quantity available',
  requestedQuantity: 'Quantity needed',
  unit: 'Unit',
  grade: 'Grade / quality',
  location: 'Location',
  businessName: 'Business name (optional)',
  deliveryLocation: 'Delivery location',
  pricePerUnit: 'Asking price per unit (₹)',
  maxPricePerUnit: 'Maximum price per unit (₹)',
  availableUntil: 'Available until (optional)',
  requiredBy: 'Needed by (optional)',
  allowPartial: 'Accept fulfilment from multiple farmers',
  description: 'Description',
};

function initialContext(role, pathname) {
  if (role === 'farmer' && pathname.startsWith('/farmer')) {
    return 'listing';
  }
  if (role === 'buyer' && pathname.startsWith('/buyer')) {
    return 'demand';
  }
  return 'marketplace';
}

function fieldsForPreview(preview) {
  if (preview.kind === 'profile' && preview.role === 'farmer') return ['location'];
  if (preview.kind === 'profile') return ['location', 'businessName'];
  if (preview.kind === 'listing') {
    return ['crop', 'quantity', 'unit', 'grade', 'location', 'pricePerUnit', 'availableUntil', 'description'];
  }
  return ['crop', 'requestedQuantity', 'unit', 'grade', 'deliveryLocation', 'maxPricePerUnit', 'requiredBy', 'allowPartial'];
}

export default function AssistantWidget() {
  const { user } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [context, setContext] = useState(() => initialContext(user?.role, location.pathname));
  const [language, setLanguage] = useState('en');
  const [messages, setMessages] = useState([]);
  const [conversationState, setConversationState] = useState({});
  const [preview, setPreview] = useState(null);
  const [editablePreview, setEditablePreview] = useState(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef(null);

  useEffect(() => {
    if (user?.role === 'farmer' || user?.role === 'buyer') {
      setContext(initialContext(user.role, location.pathname));
    }
  }, [user, location.pathname]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, preview, sending]);

  const suggestions = useMemo(() => {
    if (user?.role === 'farmer') {
      return [
        { label: 'Create a produce listing', context: 'listing', message: 'Help me create a produce listing.' },
        { label: 'How do I sell here?', context: 'onboarding', message: 'Explain how FasalSync works for a farmer.' },
        { label: 'Respond to buyer requests', context: 'marketplace', message: 'How do I respond to a buyer request?' },
      ];
    }
    return [
      { label: 'Post a buyer request', context: 'demand', message: 'Help me create a buyer demand request.' },
      { label: 'How do I shop?', context: 'onboarding', message: 'Explain how I can find and buy produce.' },
      { label: 'Review farmer offers', context: 'marketplace', message: 'How do I review offers on my request?' },
    ];
  }, [user?.role]);

  if (!['farmer', 'buyer'].includes(user?.role)) return null;

  function resetConversation(nextContext = context) {
    setContext(nextContext);
    setMessages([]);
    setConversationState({
      ...(user?.location ? { location: user.location } : {}),
      ...(user?.business_name ? { business_name: user.business_name } : {}),
    });
    setPreview(null);
    setEditablePreview(null);
    setError('');
  }

  async function sendMessage(message = input, mode = context, options = {}) {
    const text = message.trim();
    if (!text || sending) return;
    const priorMessages = options.fresh ? [] : options.retry ? messages.slice(0, -1) : messages;
    if (!options.retry) {
      setMessages([...priorMessages, { role: 'user', content: text }]);
      setInput('');
    }
    setSending(true);
    setError('');

    try {
      const response = await sendAssistantMessage({
        context: mode,
        language,
        message: text,
        history: priorMessages.slice(-12).map(({ role: messageRole, content }) => ({
          role: messageRole,
          content,
        })),
        state: options.fresh ? {} : conversationState,
      });
      setConversationState(response.state || {});
      setPreview(response.preview || null);
      setEditablePreview(response.preview || null);
      setMessages((current) => [...current, {
        role: 'assistant',
        content: response.reply,
        providerStatus: response.provider_status,
      }]);
    } catch (err) {
      setError(err.message || 'The assistant could not reply. Try again.');
    } finally {
      setSending(false);
    }
  }

  function startSuggestion(suggestion) {
    resetConversation(suggestion.context);
    setOpen(true);
    window.setTimeout(() => sendMessage(suggestion.message, suggestion.context, { fresh: true }), 0);
  }

  async function confirmPreview() {
    if (!editablePreview || submitting) return;
    setSubmitting(true);
    setError('');
    const isListing = editablePreview.kind === 'listing';
    const isProfile = editablePreview.kind === 'profile';
    const endpoint = isProfile
      ? (editablePreview.role === 'farmer' ? '/api/farmers/me' : '/api/buyers/me')
      : isListing ? '/api/products' : '/api/demands';
    const payload = isProfile
      ? {
          location: editablePreview.location,
          ...(editablePreview.role === 'buyer' ? { businessName: editablePreview.businessName || undefined } : {}),
        }
      : isListing
      ? {
          crop: editablePreview.crop,
          quantity: Number(editablePreview.quantity),
          unit: editablePreview.unit,
          grade: editablePreview.grade,
          location: editablePreview.location,
          pricePerUnit: Number(editablePreview.pricePerUnit),
          availableUntil: editablePreview.availableUntil || undefined,
          description: editablePreview.description || undefined,
        }
      : {
          crop: editablePreview.crop,
          requestedQuantity: Number(editablePreview.requestedQuantity),
          unit: editablePreview.unit,
          grade: editablePreview.grade,
          deliveryLocation: editablePreview.deliveryLocation,
          maxPricePerUnit: editablePreview.maxPricePerUnit === '' || editablePreview.maxPricePerUnit == null
            ? undefined : Number(editablePreview.maxPricePerUnit),
          requiredBy: editablePreview.requiredBy || undefined,
          allowPartial: Boolean(editablePreview.allowPartial),
        };

    try {
      await api(endpoint, {
        method: isProfile ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
      setMessages((current) => [...current, {
        role: 'assistant',
        content: isProfile
          ? 'Your profile details have been updated.'
          : isListing
          ? 'Your listing has been published using the details you reviewed.'
          : 'Your demand request has been posted using the details you reviewed.',
      }]);
      setPreview(null);
      setEditablePreview(null);
      setConversationState({});
    } catch (err) {
      setError(err.message || 'Could not submit this information. Please review the form fields.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="assistant-widget">
      {open && (
        <section className="assistant-window" aria-label="FasalSync AI Assistant">
          <header className="assistant-header">
            <div className="assistant-identity">
              <span className="assistant-avatar" aria-hidden="true">F</span>
              <div><strong>FasalSync assistant</strong><small>{user.role === 'farmer' ? 'Farmer guide' : 'Buyer guide'}</small></div>
            </div>
            <div className="assistant-header-actions">
              <label className="assistant-language">
                <span className="sr-only">Assistant language</span>
                <select value={language} onChange={(event) => setLanguage(event.target.value)} aria-label="Assistant language">
                  <option value="en">EN</option>
                  <option value="hi">हि</option>
                </select>
              </label>
              <button type="button" className="assistant-icon-button" onClick={() => resetConversation()} aria-label="Start a new conversation" title="New conversation">↻</button>
              <button type="button" className="assistant-icon-button" onClick={() => setOpen(false)} aria-label="Close assistant">×</button>
            </div>
          </header>

          <div className="assistant-mode-row">
            {suggestions.slice(0, 2).map((suggestion) => (
              <button type="button" key={suggestion.context} onClick={() => startSuggestion(suggestion)}>
                {suggestion.label}
              </button>
            ))}
          </div>

          <div className="assistant-messages" ref={scrollRef} aria-live="polite">
            {messages.length === 0 && (
              <div className="assistant-welcome">
                <span>Namaste · Hello</span>
                <p>{user.role === 'farmer'
                  ? 'I can help you understand FasalSync, draft a listing from your own details, or respond to buyer requests.'
                  : 'I can help you shop, understand farmer offers, or prepare a demand request for your review.'}</p>
              </div>
            )}
            {messages.map((item, index) => (
              <div className={`assistant-message assistant-message-${item.role}`} key={`${index}-${item.role}`}>
                <p>{item.content}</p>
                {item.providerStatus === 'unavailable' && <small>Using fallback guidance</small>}
              </div>
            ))}
            {sending && <div className="assistant-message assistant-message-assistant assistant-typing" aria-label="Assistant is responding"><i /><i /><i /></div>}
            {error && <p className="assistant-error" role="alert">{error} <button type="button" onClick={() => sendMessage(messages.at(-1)?.content || '', context, { retry: true })}>Retry</button></p>}
            {preview && editablePreview && (
              <form className="assistant-preview" onSubmit={(event) => { event.preventDefault(); confirmPreview(); }}>
                <div className="assistant-preview-heading"><strong>Review before submitting</strong><button type="button" onClick={() => { setPreview(null); setEditablePreview(null); }}>Cancel</button></div>
                <p>{preview.kind === 'profile' ? 'Check your profile details. Nothing is saved until you confirm.' : preview.kind === 'listing' ? 'Edit any details. Nothing is published until you confirm.' : 'Check your request. Nothing is posted until you confirm.'}</p>
                {fieldsForPreview(preview).map((field) => (
                  <label key={field}>
                    {fieldLabels[field]}
                    {field === 'unit' ? (
                      <select value={editablePreview[field] || 'kg'} onChange={(event) => setEditablePreview((current) => ({ ...current, [field]: event.target.value }))}>
                        <option value="kg">kg</option><option value="quintal">quintal</option><option value="tonne">tonne</option>
                      </select>
                    ) : field === 'allowPartial' ? (
                      <input type="checkbox" checked={Boolean(editablePreview[field])} onChange={(event) => setEditablePreview((current) => ({ ...current, [field]: event.target.checked }))} />
                    ) : field === 'description' ? (
                      <textarea rows="3" value={editablePreview[field] || ''} onChange={(event) => setEditablePreview((current) => ({ ...current, [field]: event.target.value }))} />
                    ) : (
                      <input
                        type={['quantity', 'requestedQuantity', 'pricePerUnit', 'maxPricePerUnit'].includes(field) ? 'number' : ['availableUntil', 'requiredBy'].includes(field) ? 'date' : 'text'}
                        min={['quantity', 'requestedQuantity', 'pricePerUnit', 'maxPricePerUnit'].includes(field) ? '0' : undefined}
                        step={['quantity', 'requestedQuantity', 'pricePerUnit', 'maxPricePerUnit'].includes(field) ? '0.01' : undefined}
                        value={editablePreview[field] ?? ''}
                        onChange={(event) => setEditablePreview((current) => ({ ...current, [field]: event.target.value }))}
                        required={!['availableUntil', 'maxPricePerUnit', 'requiredBy'].includes(field)}
                      />
                    )}
                  </label>
                ))}
                <button className="btn assistant-submit" type="submit" disabled={submitting}>
                  {submitting ? 'Submitting…' : preview.kind === 'profile' ? 'Confirm profile details' : preview.kind === 'listing' ? 'Confirm and publish listing' : 'Confirm and post request'}
                </button>
              </form>
            )}
          </div>

          {messages.length === 0 && (
            <div className="assistant-suggestions">
              {suggestions.map((suggestion) => (
                <button type="button" key={`${suggestion.context}-${suggestion.label}`} onClick={() => startSuggestion(suggestion)}>{suggestion.label}</button>
              ))}
            </div>
          )}

          <form className="assistant-composer" onSubmit={(event) => { event.preventDefault(); sendMessage(); }}>
            <input value={input} onChange={(event) => setInput(event.target.value)} maxLength="1200" placeholder={language === 'hi' ? 'अपना संदेश लिखें…' : 'Ask or describe what you need…'} aria-label="Message the assistant" />
            <button type="submit" className="btn" disabled={sending || !input.trim()} aria-label="Send message">↑</button>
          </form>
          <div className="assistant-disclaimer">AI suggestions can be wrong. Review all details before submitting.</div>
        </section>
      )}
      <button type="button" className="assistant-launcher" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-label="Open FasalSync AI Assistant">
        <span aria-hidden="true">✳</span><span>FasalSync AI</span>
      </button>
    </div>
  );
}
