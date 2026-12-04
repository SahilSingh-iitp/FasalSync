import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import PreAuthAssistant from '../../components/ai-assistant/PreAuthAssistant';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';

export default function Login() {
  const [message, setMessage] = useState('');
  const [helpRole, setHelpRole] = useState('buyer');
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  async function handleSubmit(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);

    try {
      const data = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: values.get('email'),
          password: values.get('password'),
        }),
      });

      login(data);
      navigate(data.user.role === 'buyer' ? '/buyer' : '/farmer');
    } catch (error) {
      setMessage(error.message);
    }
  }

  return (
    <section className="section auth-section">
      <div className="auth-layout">
        <form className="panel form narrow auth-form" onSubmit={handleSubmit}>
          <span className="market-kicker">YOUR LOCAL HARVEST, READY WHEN YOU ARE</span>
          <h1>Welcome back</h1>
          {location.state?.message && <p className="notice" role="status">{location.state.message}</p>}
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <Link className="forgot-password-link" to="/forgot-password">Forgot password?</Link>
          <label>
            Password
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          <button className="btn" type="submit">Sign in</button>
          {message && <p className="notice" role="alert">{message}</p>}
        </form>
        <PreAuthAssistant role={helpRole} onRoleChange={setHelpRole} />
      </div>
    </section>
  );
}
