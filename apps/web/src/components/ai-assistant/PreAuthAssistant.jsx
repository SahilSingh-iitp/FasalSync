import { useEffect, useState } from 'react';
import { sendPreAuthOnboardingMessage } from '../../services/api';

const helpByRole = {
  farmer: [
    'How do I start selling my produce?',
    'What can farmers do on FasalSync?',
  ],
  buyer: [
    'How do I find and order produce?',
    'What can buyers do on FasalSync?',
  ],
};

export default function PreAuthAssistant({ role, onRoleChange }) {
  const [localRole, setLocalRole] = useState('buyer');
  const [language, setLanguage] = useState('en');
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const activeRole = role || localRole;
  const questions = helpByRole[activeRole];

  useEffect(() => {
    setMessages([]);
    setError('');
  }, [activeRole]);

  async function ask(question) {
    const message = question.trim();
    if (!message || sending) return;
    const nextMessages = [...messages, { role: 'user', content: message }];
    setMessages(nextMessages);
    setInput('');
    setError('');
    setSending(true);

    try {
      const response = await sendPreAuthOnboardingMessage({
        role: activeRole,
        language,
        message,
        history: messages.slice(-12).map(({ role: messageRole, content }) => ({
          role: messageRole,
          content,
        })),
      });
      setMessages((current) => [...current, {
        role: 'assistant',
        content: response.reply,
        providerStatus: response.provider_status,
      }]);
    } catch (requestError) {
      setError(requestError.message || 'Onboarding help is temporarily unavailable.');
    } finally {
      setSending(false);
    }
  }

  return (
    <aside className="preauth-assistant panel" aria-label="FasalSync onboarding assistant">
      <div className="preauth-assistant-heading">
        <span className="assistant-avatar" aria-hidden="true">F</span>
        <div><span className="market-kicker">HERE TO HELP</span><h2>New to FasalSync?</h2></div>
        <label className="preauth-language">
          <span className="sr-only">Assistant language</span>
          <select value={language} onChange={(event) => setLanguage(event.target.value)} aria-label="Assistant language">
            <option value="en">EN</option>
            <option value="hi">हि</option>
          </select>
        </label>
      </div>

      {onRoleChange && (
        <label className="preauth-role-label">
          I’m joining as a
          <select value={activeRole} onChange={(event) => (onRoleChange || setLocalRole)(event.target.value)}>
            <option value="buyer">Buyer</option>
            <option value="farmer">Farmer</option>
          </select>
        </label>
      )}

      <p className="preauth-assistant-intro">
        {activeRole === 'farmer'
          ? 'Ask how to create a farmer account, list your harvest, or connect with buyers.'
          : 'Ask how to create a buyer account, browse produce, or post a request.'}
      </p>

      <div className="preauth-messages" aria-live="polite">
        {messages.length === 0 ? (
          <div className="preauth-welcome"><span aria-hidden="true">✳</span><p>What would you like to know before you join?</p></div>
        ) : messages.map((item, index) => (
          <div className={`assistant-message assistant-message-${item.role}`} key={`${index}-${item.role}`}>
            <p>{item.content}</p>
            {item.providerStatus === 'unavailable' && <small>Showing guided help</small>}
          </div>
        ))}
        {sending && <p className="preauth-loading" role="status">Preparing an answer…</p>}
      </div>

      {messages.length === 0 && (
        <div className="preauth-question-list">
          {questions.map((question) => (
            <button type="button" key={question} onClick={() => ask(question)} disabled={sending}>{question}</button>
          ))}
        </div>
      )}

      {error && <p className="preauth-error" role="alert">{error}</p>}

      <form className="preauth-composer" onSubmit={(event) => { event.preventDefault(); ask(input); }}>
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          maxLength="1200"
          placeholder={language === 'hi' ? 'अपना सवाल पूछें…' : 'Ask a question…'}
          aria-label="Ask the onboarding assistant"
        />
        <button className="btn" type="submit" disabled={sending || !input.trim()}>Ask</button>
      </form>
      <p className="preauth-privacy">For your privacy, don’t enter passwords, payment details, or personal documents here.</p>
    </aside>
  );
}
