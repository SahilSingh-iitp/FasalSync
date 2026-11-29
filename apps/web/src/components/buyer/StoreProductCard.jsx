import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { money, quantity } from '../../utils/format';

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

export default function StoreProductCard({ item }) {
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);

  function handleAdd() {
    const success = addItem(item);
    setAdded(success);
    if (success) window.setTimeout(() => setAdded(false), 1600);
  }

  return (
    <article className="store-card">
      <div className="store-card-image" aria-hidden="true">
        <span>{cropEmoji(item.crop)}</span>
        <small>Grown with care</small>
      </div>
      <div className="store-card-content">
        <div className="store-card-topline">
          <span className="eyebrow">FARM FRESH</span>
          <span className="grade-pill">{item.grade || 'standard'} grade</span>
        </div>
        <h2><Link className="store-product-link" to={`/products/${item.id}`}>{item.crop}</Link></h2>
        <div className="store-rating">
          {Number(item.review_count) > 0 ? (
            <><strong>★ {Number(item.average_rating).toFixed(1)}</strong><span>({item.review_count} {Number(item.review_count) === 1 ? 'review' : 'reviews'})</span></>
          ) : (
            <span>New listing</span>
          )}
        </div>
        <p className="store-location">📍 {item.location}</p>
        <p className="store-farmer">Sold by {item.farmer_name || 'Local farmer'}</p>
        <div className="store-card-bottom">
          <div>
            <strong className="store-price">{money(item.price_per_unit)}</strong>
            <span className="price-unit"> / {item.unit}</span>
            <p className="stock-label">{quantity(item.quantity, item.unit)} available</p>
          </div>
          <button className="btn add-cart-button" type="button" onClick={handleAdd}>
            {added ? 'Added ✓' : 'Add to cart'}
          </button>
        </div>
      </div>
    </article>
  );
}
