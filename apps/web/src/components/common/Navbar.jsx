import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { itemCount } = useCart();

  return (
    <nav className="nav">
      <Link className="brand" to="/">
        🌱 FasalSync
      </Link>

      <div>
        <Link to="/products">Produce</Link>
        <Link to="/cart" className="cart-nav-link">Cart{itemCount > 0 ? ` (${itemCount})` : ''}</Link>
        <Link to="/farmer">Farmer</Link>
        <Link to="/buyer">Buyer</Link>

        {user ? (
          <>
            <Link to="/orders">Orders</Link>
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
