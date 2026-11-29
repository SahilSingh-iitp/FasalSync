import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useApi } from '../hooks/useApi';
import { useCart } from '../context/CartContext';
import { getProduct } from '../services/api';
import { money, quantity } from '../utils/format';

function cropEmoji(crop = '') {
  const name = crop.toLowerCase();
  if (name.includes('mango')) return '🥭';
  if (name.includes('tomato')) return '🍅';
  if (name.includes('onion')) return '🧅';
  if (name.includes('spinach') || name.includes('green')) return '🥬';
  if (name.includes('okra')) return '🥒';
  if (name.includes('rice')) return '🍚';
  if (name.includes('potato')) return '🥔';
  if (name.includes('banana')) return '🍌';
  return '🌾';
}

export default function ProductDetail() {
  const { id } = useParams();
  const { data, loading, error } = useApi(() => getProduct(id), [id]);
  const { addItem } = useCart();
  const [requestedQuantity, setRequestedQuantity] = useState('1');
  const [message, setMessage] = useState('');

  function handleAdd() {
    const amount = Number(requestedQuantity);
    if (amount <= 0 || amount > Number(data.quantity)) {
      setMessage(`Enter a quantity up to ${data.quantity} ${data.unit}.`);
      return;
    }
    if (addItem(data, amount)) {
      setMessage(`${quantity(amount, data.unit)} ${data.crop} added to your cart.`);
    } else {
      setMessage('This quantity cannot be added to your cart.');
    }
  }

  if (loading) return <section className="section"><p>Loading produce details…</p></section>;
  if (error || !data) {
    return (
      <section className="section">
        <p className="notice" role="alert">{error || 'Produce listing not found.'}</p>
        <Link className="btn" to="/products">Back to produce</Link>
      </section>
    );
  }

  return (
    <section className="section product-detail-page">
      <p className="breadcrumb"><Link to="/products">Produce</Link><span> / </span>{data.crop}</p>
      <div className="product-detail-layout">
        <div className="product-detail-art"><span>{cropEmoji(data.crop)}</span><small>FARM FRESH · HARVESTED WITH CARE</small></div>
        <div className="product-detail-info">
          <span className="eyebrow">FARM DIRECT</span>
          <h1>{data.crop}</h1>
          <div className="detail-rating">
            {Number(data.review_count) > 0 ? <><strong>★ {Number(data.average_rating).toFixed(1)}</strong><span>{data.review_count} verified {Number(data.review_count) === 1 ? 'review' : 'reviews'}</span></> : <span>New to the marketplace</span>}
          </div>
          <p className="detail-description">{data.description || 'Fresh, carefully selected produce from a local farmer.'}</p>
          <p className="detail-price">{money(data.price_per_unit)} <span>/ {data.unit}</span></p>
          <p className="detail-stock">{quantity(data.quantity, data.unit)} available · Grade {data.grade}</p>

          <div className="seller-panel">
            <span className="seller-avatar">🌱</span>
            <div><small>GROWN BY</small><strong>{data.farmer_name}</strong><span>📍 {data.farmer_location || data.location}</span></div>
          </div>

          <div className="detail-buy-row">
            <label>Quantity ({data.unit})<input type="number" min="0.01" max={data.quantity} step="0.01" value={requestedQuantity} onChange={(event) => setRequestedQuantity(event.target.value)} /></label>
            <button className="btn market-primary" type="button" onClick={handleAdd}>Add to cart</button>
          </div>
          {message && <p className="notice" role="status">{message}</p>}
          <p className="detail-delivery-note">Freshness and delivery are coordinated directly with the farmer after checkout.</p>
        </div>
      </div>
    </section>
  );
}
