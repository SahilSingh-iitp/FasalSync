import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { createPurchaseOrder } from '../services/api';
import { money } from '../utils/format';
import { fallbackProduceImage, produceImage } from '../utils/produceImage';
import { useState } from 'react';

const CHECKOUT_ATTEMPT_KEY = 'fasalsync_checkout_attempt';

function newIdempotencyKey() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
    const random = Math.floor(Math.random() * 16);
    return (character === 'x' ? random : (random & 0x3) | 0x8).toString(16);
  });
}

function checkoutKeyFor(payload) {
  const fingerprint = JSON.stringify(payload);
  try {
    const previous = JSON.parse(sessionStorage.getItem(CHECKOUT_ATTEMPT_KEY) || 'null');
    if (previous?.fingerprint === fingerprint && previous.key) return previous.key;
    const key = newIdempotencyKey();
    sessionStorage.setItem(CHECKOUT_ATTEMPT_KEY, JSON.stringify({ fingerprint, key }));
    return key;
  } catch {
    return newIdempotencyKey();
  }
}

export default function Cart() {
  const { items, itemCount, total, setQuantity, removeItem, clearCart } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleCheckout(event) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError('');
    const payload = {
      deliveryLocation,
      items: items.map((item) => ({
        productId: item.id,
        quantity: Number(item.quantity),
        pricePerUnit: item.price,
      })),
    };
    const idempotencyKey = checkoutKeyFor(payload);
    try {
      const order = await createPurchaseOrder(payload, idempotencyKey);
      clearCart();
      try { sessionStorage.removeItem(CHECKOUT_ATTEMPT_KEY); } catch { /* storage may be disabled */ }
      navigate('/orders', { state: { placedOrderId: order.id } });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="section cart-page">
      <span className="eyebrow">YOUR BASKET</span>
      <h1>Shopping cart</h1>

      {items.length === 0 ? (
        <div className="panel empty-cart">
          <div className="empty-cart-icon">🧺</div>
          <h2>Your cart is ready for something fresh.</h2>
          <p>Browse produce from local farmers and add items to your cart.</p>
          <Link className="btn" to="/products">Browse produce</Link>
        </div>
      ) : (
        <div className="cart-layout">
          <div className="cart-items">
            {items.map((item) => (
              <article className="panel cart-item" key={item.id}>
                <img
                  className="cart-item-icon"
                  src={produceImage(item)}
                  alt={`${item.crop} produce`}
                  onError={(event) => {
                    event.currentTarget.onerror = null;
                    event.currentTarget.src = fallbackProduceImage();
                  }}
                />
                <div className="cart-item-info">
                  <h2>{item.crop}</h2>
                  <p>Sold by {item.farmerName}</p>
                  <p>📍 {item.location}</p>
                  <strong>{money(item.price)} / {item.unit}</strong>
                </div>
                <div className="cart-item-controls">
                  <label>
                    Quantity
                    <input type="number" min="0.01" max={item.stock} step="0.01" value={item.quantity} onChange={(event) => setQuantity(item.id, event.target.value)} />
                  </label>
                  <strong>{money(item.price * item.quantity)}</strong>
                  <button className="text-button remove-cart-item" type="button" onClick={() => removeItem(item.id)}>Remove</button>
                </div>
              </article>
            ))}
          </div>

          <form className="panel cart-summary" onSubmit={handleCheckout}>
            <h2>Order summary</h2>
            <p><span>Items</span><span>{itemCount}</span></p>
            <p><span>Subtotal</span><strong>{money(total)}</strong></p>
            <p className="cart-shipping-note">Delivery fees are arranged with the farmer.</p>
            {user?.role === 'buyer' ? (
              <>
                <label className="delivery-field">
                  Delivery address or location
                  <input value={deliveryLocation} onChange={(event) => setDeliveryLocation(event.target.value)} minLength="3" maxLength="220" required placeholder="Street, village, district" />
                </label>
                <p className="payment-note">Payment is arranged directly with the farmer. Online payment is not enabled yet.</p>
                {error && <p className="notice" role="alert">{error}</p>}
                <button className="btn checkout-button" type="submit" disabled={submitting || items.length === 0}>
                  {submitting ? 'Placing order…' : 'Place order'}
                </button>
              </>
            ) : user ? (
              <p className="notice">Checkout is available to buyer accounts.</p>
            ) : (
              <p className="notice">Please <Link to="/login">sign in as a buyer</Link> to place this order.</p>
            )}
            <Link className="continue-shopping" to="/products">Continue shopping</Link>
          </form>
        </div>
      )}
    </section>
  );
}
