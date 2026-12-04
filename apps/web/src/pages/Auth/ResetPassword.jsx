import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../services/api';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const password = values.get('password');
    if (password !== values.get('confirmPassword')) {
      setError('The passwords do not match.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const result = await api('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password }),
      });
      navigate('/login', { replace: true, state: { message: result.message } });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="section auth-section reset-page">
      <form className="panel form narrow auth-form" onSubmit={handleSubmit}>
        <span className="market-kicker">SECURE ACCOUNT RECOVERY</span>
        <h1>Choose a new password</h1>
        {!token ? <p className="notice" role="alert">This reset link is missing its token. Request a new one.</p> : (
          <>
            <label>New password<input name="password" type="password" autoComplete="new-password" minLength="8" maxLength="72" required /></label>
            <label>Confirm new password<input name="confirmPassword" type="password" autoComplete="new-password" minLength="8" maxLength="72" required /></label>
            {error && <p className="notice" role="alert">{error}</p>}
            <button className="btn" type="submit" disabled={submitting}>{submitting ? 'Updating…' : 'Update password'}</button>
          </>
        )}
        <Link className="continue-shopping" to="/forgot-password">Request another reset link</Link>
      </form>
    </section>
  );
}
