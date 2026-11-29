import { useCallback, useEffect, useState } from 'react';
import { api, getDemands, getMyProducts, getProducts } from '../services/api';
import { useAuth } from '../context/AuthContext';
import ListingCard from '../components/farmer/ListingCard';
import MyListings from '../components/farmer/MyListings';

export default function FarmerDashboard() {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [demands, setDemands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [listingMessage, setListingMessage] = useState('');
  const [offerMessages, setOfferMessages] = useState({});
  const [submitting, setSubmitting] = useState('');

  const refreshData = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [productData, demandData] = await Promise.all([
        user?.role === 'farmer' ? getMyProducts() : getProducts(),
        getDemands(),
      ]);
      setProducts(productData);
      setDemands(demandData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  async function handleListingSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);

    try {
      await api('/api/products', {
        method: 'POST',
        body: JSON.stringify({
          crop: values.get('crop'),
          quantity: Number(values.get('quantity')),
          unit: values.get('unit'),
          grade: values.get('grade'),
          location: values.get('location'),
          pricePerUnit: Number(values.get('price')),
        }),
      });

      form.reset();
      setListingMessage('Listing created.');
      await refreshData();
    } catch (err) {
      setListingMessage(err.message);
    }
  }

  async function handleOfferSubmit(event, demandId) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);

    setSubmitting(demandId);
    setOfferMessages((current) => ({ ...current, [demandId]: '' }));

    try {
      await api(`/api/demands/${demandId}/offers`, {
        method: 'POST',
        body: JSON.stringify({
          offeredQuantity: Number(values.get('quantity')),
          pricePerUnit: Number(values.get('price')),
          message: values.get('message') || undefined,
        }),
      });

      form.reset();
      setOfferMessages((current) => ({
        ...current,
        [demandId]: 'Offer sent to the buyer.',
      }));
    } catch (err) {
      setOfferMessages((current) => ({
        ...current,
        [demandId]: err.message,
      }));
    } finally {
      setSubmitting('');
    }
  }

  return (
    <section className="section">
      <span className="eyebrow">FARMER SPACE</span>
      <h1>Your produce, your terms.</h1>
      <p>List your harvest or respond to a buyer’s request.</p>

      <div className="dashboard-grid">
        <form className="panel form" onSubmit={handleListingSubmit}>
          <h2>Create a listing</h2>

          <label>
            Crop
            <input name="crop" required placeholder="e.g. Tomato" />
          </label>

          <div className="two">
            <label>
              Quantity
              <input
                name="quantity"
                type="number"
                min="0.01"
                step="0.01"
                required
              />
            </label>

            <label>
              Unit
              <select name="unit">
                <option value="kg">kg</option>
                <option value="quintal">quintal</option>
                <option value="tonne">tonne</option>
              </select>
            </label>
          </div>

          <div className="two">
            <label>
              Grade
              <input name="grade" defaultValue="standard" />
            </label>

            <label>
              Price per unit (₹)
              <input
                name="price"
                type="number"
                min="0"
                step="0.01"
                required
              />
            </label>
          </div>

          <label>
            Location
            <input name="location" required placeholder="Village, district" />
          </label>

          <button className="btn">Publish listing</button>

          {listingMessage && (
            <p className="notice" role="status">
              {listingMessage}
            </p>
          )}
        </form>

        <div>
          <h2>Open buyer requests</h2>

          {!user && (
            <p className="notice">
              Sign in with a farmer account to send offers.
            </p>
          )}

          {user && user.role !== 'farmer' && (
            <p className="notice">
              Sending offers is available to farmer accounts.
            </p>
          )}

          {loading && <p>Loading requests…</p>}
          {error && (
            <p className="notice" role="alert">
              {error}
            </p>
          )}
          {!loading && !error && demands.length === 0 && (
            <p className="notice">There are no open buyer requests yet.</p>
          )}

          {demands.map((demand) => (
            <article className="panel demand-panel" key={demand.id}>
              <h3>{demand.crop}</h3>
              <p>
                Requested: {demand.requested_quantity} {demand.unit}
              </p>
              <p>Grade: {demand.grade}</p>
              <p>Delivery: {demand.delivery_location}</p>
              {demand.max_price_per_unit != null && (
                <p>Buyer’s max price: ₹{demand.max_price_per_unit} / {demand.unit}</p>
              )}

              {user?.role === 'farmer' && (
                <form
                  className="form offer-form"
                  onSubmit={(event) => handleOfferSubmit(event, demand.id)}
                >
                  <h4>Send an offer</h4>

                  <div className="two">
                    <label>
                      Quantity
                      <input
                        name="quantity"
                        type="number"
                        min="0.01"
                        step="0.01"
                        required
                      />
                    </label>

                    <label>
                      Price per unit (₹)
                      <input
                        name="price"
                        type="number"
                        min="0"
                        step="0.01"
                        required
                      />
                    </label>
                  </div>

                  <label>
                    Message (optional)
                    <input
                      name="message"
                      maxLength="500"
                      placeholder="Share harvest or delivery details"
                    />
                  </label>

                  <button
                    className="btn"
                    disabled={submitting === demand.id}
                  >
                    {submitting === demand.id ? 'Sending…' : 'Send offer'}
                  </button>

                  {offerMessages[demand.id] && (
                    <p className="notice" role="status">
                      {offerMessages[demand.id]}
                    </p>
                  )}
                </form>
              )}
            </article>
          ))}

          {user?.role === 'farmer' ? (
            <MyListings products={products} onChanged={refreshData} />
          ) : (
            <>
              <h2 className="subsection-title">Marketplace listings</h2>
              {products.slice(0, 5).map((product) => (
                <ListingCard key={product.id} item={product} />
              ))}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
