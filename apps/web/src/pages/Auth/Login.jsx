import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function Login() {
  const [message, setMessage] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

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
    } catch (err) {
      setMessage(err.message);
    }
  }

  return (
    <section className="section">
      <form className="panel form narrow" onSubmit={handleSubmit}>
        <h1>Welcome back</h1>

        <label>
          Email
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
          />
        </label>

        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>

        <button className="btn">Sign in</button>

        {message && (
          <p className="notice" role="alert">
            {message}
          </p>
        )}
      </form>
    </section>
  );
}