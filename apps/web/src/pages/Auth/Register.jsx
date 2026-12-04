import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PreAuthAssistant from '../../components/ai-assistant/PreAuthAssistant';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';

export default function Register() {
  const [message, setMessage] = useState('');
  const [role, setRole] = useState('farmer');
  const { login } = useAuth();
  const navigate = useNavigate();

  async function handleSubmit(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);

    try {
      const data = await api('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: values.get('name'),
          email: values.get('email'),
          password: values.get('password'),
          role: values.get('role'),
          location: values.get('location'),
          businessName: values.get('businessName') || undefined,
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
          <span className="market-kicker">JOIN THE FASALSYNC COMMUNITY</span>
          <h1>Create account</h1>
          <label>
            Full name
            <input name="name" autoComplete="name" required />
          </label>
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label>
            Password
            <input name="password" type="password" autoComplete="new-password" minLength="8" required />
          </label>
          <label>
            Account type
            <select name="role" value={role} onChange={(event) => setRole(event.target.value)}>
              <option value="farmer">Farmer</option>
              <option value="buyer">Buyer</option>
            </select>
          </label>
          {role === 'buyer' && (
            <label>
              Business name (optional)
              <input name="businessName" autoComplete="organization" placeholder="For shops, restaurants, or institutions" />
            </label>
          )}
          <label>
            Location
            <input name="location" autoComplete="address-level2" />
          </label>
          <button className="btn" type="submit">Create account</button>
          {message && <p className="notice" role="alert">{message}</p>}
        </form>
        <PreAuthAssistant role={role} />
      </div>
    </section>
  );
}
