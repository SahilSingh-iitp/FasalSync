import { useState } from 'react';
import { updateProduct, updateProductStatus } from '../../services/api';
import { money, quantity } from '../../utils/format';

export default function MyListings({ products, onChanged }) {
  const [editingId, setEditingId] = useState('');
  const [busyId, setBusyId] = useState('');
  const [message, setMessage] = useState('');

  async function handleUpdate(event, productId) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusyId(productId);
    setMessage('');

    try {
      await updateProduct(productId, {
        crop: values.get('crop'),
        quantity: Number(values.get('quantity')),
        unit: values.get('unit'),
        grade: values.get('grade'),
        location: values.get('location'),
        pricePerUnit: Number(values.get('price')),
        description: values.get('description') || undefined,
        availableUntil: values.get('availableUntil') || undefined,
        imageUrl: values.get('imageUrl') || undefined,
      });
      setEditingId('');
      setMessage('Listing updated.');
      await onChanged();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusyId('');
    }
  }

  async function toggleStatus(product) {
    const status = product.status === 'active' ? 'paused' : 'active';
    setBusyId(product.id);
    setMessage('');
    try {
      await updateProductStatus(product.id, status);
      setMessage(status === 'active' ? 'Listing is active.' : 'Listing paused.');
      await onChanged();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusyId('');
    }
  }

  return (
    <section className="my-listings">
      <h2>Your produce listings</h2>
      {message && <p className="notice" role="status">{message}</p>}
      {products.length === 0 && (
        <p className="notice">You haven’t published any listings yet.</p>
      )}

      {products.map((product) => (
        <article className="panel managed-listing" key={product.id}>
          <div className="managed-listing-heading">
            <div>
              <h3>{product.crop}</h3>
              <p>{quantity(product.quantity, product.unit)} · Grade {product.grade}</p>
              <p>📍 {product.location}</p>
              <strong>{money(product.price_per_unit)} / {product.unit}</strong>
            </div>
            <span className={`listing-status listing-${product.status}`}>
              {product.status.replace('_', ' ')}
            </span>
          </div>

          {editingId === product.id ? (
            <form className="form edit-listing-form" onSubmit={(event) => handleUpdate(event, product.id)}>
              <label>Crop<input name="crop" defaultValue={product.crop} required /></label>
              <div className="two">
                <label>Quantity<input name="quantity" type="number" min="0.01" step="0.01" defaultValue={product.quantity} required /></label>
                <label>Unit<select name="unit" defaultValue={product.unit}><option value="kg">kg</option><option value="quintal">quintal</option><option value="tonne">tonne</option></select></label>
              </div>
              <div className="two">
                <label>Grade<input name="grade" defaultValue={product.grade} required /></label>
                <label>Price per unit (₹)<input name="price" type="number" min="0" step="0.01" defaultValue={product.price_per_unit} required /></label>
              </div>
              <label>Location<input name="location" defaultValue={product.location} required /></label>
              <label>Description<input name="description" defaultValue={product.description || ''} /></label>
              <label>Available until<input name="availableUntil" type="date" defaultValue={product.available_until ? String(product.available_until).slice(0, 10) : ''} /></label>
              <label>Produce photo URL (optional)<input name="imageUrl" type="url" defaultValue={product.image_url || ''} placeholder="https://… (crop photo used if blank)" /></label>
              <div className="listing-actions">
                <button className="btn" disabled={busyId === product.id}>{busyId === product.id ? 'Saving…' : 'Save changes'}</button>
                <button className="text-button" type="button" onClick={() => setEditingId('')}>Close</button>
              </div>
            </form>
          ) : (
            <div className="listing-actions">
              <button className="text-button" type="button" onClick={() => setEditingId(product.id)}>Edit listing</button>
              <button className="text-button" type="button" disabled={busyId === product.id} onClick={() => toggleStatus(product)}>
                {busyId === product.id ? 'Updating…' : product.status === 'active' ? 'Pause listing' : 'Activate listing'}
              </button>
            </div>
          )}
        </article>
      ))}
    </section>
  );
}
