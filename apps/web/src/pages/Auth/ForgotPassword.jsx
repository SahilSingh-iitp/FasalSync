import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';

export default function ForgotPassword() {
  const [message, setMessage] = useState('');
  const [resetUrl, setResetUrl] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get('email');
    setSending(true);
    setError('');
    setMessage('');
    setResetUrl('');
    try {
      const result = await api('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setMessage(result.message);
      setResetUrl(result.developmentResetUrl || '');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="section auth-section reset-page">
      <form className="panel form narrow auth-form" onSubmit={handleSubmit}>
        <span className="market-kicker">ACCOUNT RECOVERY</span>
        <h1>Forgot your password?</h1>
        <p>Enter the email on your account. We’ll send a secure reset link if it matches.</p>
        <label>Email<input name="email" type="email" autoComplete="email" required maxLength="255" /></label>
        {error && <p className="notice" role="alert">{error}</p>}
        {message && <p className="notice" role="status">{message}</p>}
        {resetUrl && <p><a className="text-button" href={resetUrl}>Open local development reset link</a></p>}
        <button className="btn" type="submit" disabled={sending}>{sending ? 'Sending…' : 'Send reset link'}</button>
        <Link className="continue-shopping" to="/login">Back to sign in</Link>
      </form>
    </section>
  );
}
