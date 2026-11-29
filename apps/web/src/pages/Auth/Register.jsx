import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function Register() {
  const [message, setMessage] = useState('');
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
        <h1>Create account</h1>

        <label>
          Full name
          <input name="name" autoComplete="name" required />
        </label>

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
            autoComplete="new-password"
            minLength="8"
            required
          />
        </label>

        <label>
          Account type
          <select name="role">
            <option value="farmer">Farmer</option>
            <option value="buyer">Buyer</option>
          </select>
        </label>

        <label>
          Location
          <input name="location" autoComplete="address-level2" />
        </label>

        <button className="btn">Create account</button>

        {message && (
          <p className="notice" role="alert">
            {message}
          </p>
        )}
      </form>
    </section>
  );
}