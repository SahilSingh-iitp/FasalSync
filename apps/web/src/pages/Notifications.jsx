import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getNotifications, markNotificationRead } from '../services/api';

export default function Notifications() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const result = await getNotifications();
      setItems(result.items || []);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function openNotification(item) {
    if (!item.read_at) {
      try {
        await markNotificationRead(item.id);
        setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, read_at: new Date().toISOString() } : entry));
      } catch (requestError) {
        setError(requestError.message);
      }
    }
  }

  return (
    <section className="section notifications-page">
      <span className="eyebrow">MARKETPLACE UPDATES</span>
      <div className="section-head"><div><h1>Notifications</h1><p>Order and delivery progress from your marketplace activity.</p></div><button className="text-button" type="button" onClick={load}>Refresh</button></div>
      {loading && <p>Loading notifications…</p>}
      {error && <p className="notice" role="alert">{error}</p>}
      {!loading && !error && items.length === 0 && <div className="panel"><p>You’re all caught up. Order and delivery updates will show here.</p></div>}
      <div className="notification-list">
        {items.map((item) => (
          <article className={`panel notification-card ${item.read_at ? '' : 'is-unread'}`} key={item.id}>
            <span className="notification-mark" aria-hidden="true">{item.event_type.startsWith('delivery') ? '↗' : '🌱'}</span>
            <div><strong>{item.title}</strong><p>{item.message}</p><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString()}</time></div>
            {!item.read_at && <span className="unread-indicator" aria-label="Unread" />}
            <Link className="notification-open" to="/orders" onClick={() => openNotification(item)}>View orders</Link>
          </article>
        ))}
      </div>
    </section>
  );
}
