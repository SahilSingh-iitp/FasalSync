import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { getNotifications } from '../../services/api';
import { useEffect, useState } from 'react';

export default function Navbar() {
  const { user, logout, sessionExpired } = useAuth();
  const { itemCount } = useCart();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) { setUnreadCount(0); return undefined; }
    let active = true;
    const refresh = () => getNotifications().then((data) => {
      if (active) setUnreadCount(data.unreadCount || 0);
    }).catch(() => {});
    refresh();
    const interval = window.setInterval(refresh, 45000);
    return () => { active = false; window.clearInterval(interval); };
  }, [user]);

  return (
    <nav className="nav">
      <Link className="brand" to="/">
        🌱 FasalSync
      </Link>

      <div>
        {sessionExpired && (
          <span className="nav-session-warning" role="status">
            Session expired. Sign in again to continue.
          </span>
        )}
        <Link to="/products">Produce</Link>
        <Link to="/matches">Matches</Link>
        <Link to="/cart" className="cart-nav-link">Cart{itemCount > 0 ? ` (${itemCount})` : ''}</Link>
        <Link to="/farmer">Farmer</Link>
        <Link to="/buyer">Buyer</Link>

        {user ? (
          <>
            <Link to="/orders">Orders</Link>
            <Link className="notification-nav-link" to="/notifications" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}>
              Updates{unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? '99+' : unreadCount}</span>}
            </Link>
            <span className="nav-user">
              {user.full_name || user.fullName}
            </span>
            <button className="nav-action" onClick={logout}>
              Sign out
            </button>
          </>
        ) : (
          <>
            <Link to="/login">Sign in</Link>
            <Link to="/register">Join</Link>
          </>
        )}
      </div>
    </nav>
  );
}
