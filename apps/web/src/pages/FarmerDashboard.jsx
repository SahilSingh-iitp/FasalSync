import { useCallback, useEffect, useState } from 'react';
import { api, getDemandRecommendations, getDemands, getMyProducts, getProducts } from '../services/api';
import { useAuth } from '../context/AuthContext';
import ListingCard from '../components/farmer/ListingCard';
import MyListings from '../components/farmer/MyListings';
import StorefrontCarousel from '../components/common/StorefrontCarousel';
import PersonalizedMatches from '../components/common/PersonalizedMatches';
import WeatherIntelligence from '../components/common/WeatherIntelligence';
import MandiPriceIntelligence from '../components/common/MandiPriceIntelligence';

export default function FarmerDashboard() {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [demands, setDemands] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [recommendationError, setRecommendationError] = useState('');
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
      if (user?.role === 'farmer') {
        try {
          setRecommendations(await getDemandRecommendations());
          setRecommendationError('');
        } catch (recommendationErr) {
          setRecommendations([]);
          setRecommendationError(recommendationErr.message);
        }
      } else {
        setRecommendations([]);
        setRecommendationError('');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const matchByDemandId = new Map(
    recommendations.map((recommendation) => [recommendation.demand_id, recommendation]),
  );
  const rankedDemands = user?.role === 'farmer'
    ? [...demands].sort((first, second) =>
        (matchByDemandId.get(second.id)?.best_match.match_score ?? -1)
        - (matchByDemandId.get(first.id)?.best_match.match_score ?? -1))
    : demands;
  const availableFarmerProducts = products.filter(
    (product) => product.status === 'active'
      && Number(product.available_quantity ?? product.quantity) > 0,
  );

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
          imageUrl: values.get('imageUrl') || undefined,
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
          productId: values.get('productId'),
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
    <>
    <StorefrontCarousel variant="farmer" />
    <PersonalizedMatches />
    <section className="section intelligence-section" aria-label="Weather and mandi market intelligence">
      <div className="intelligence-layout">
        <WeatherIntelligence initialLocation={user?.location || ''} />
        <MandiPriceIntelligence />
      </div>
    </section>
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

          <label>
            Produce photo URL (optional)
            <input name="imageUrl" type="url" placeholder="https://… (crop photo used if blank)" />
          </label>

          <button className="btn">Publish listing</button>

          {listingMessage && (
            <p className="notice" role="status">
              {listingMessage}
            </p>
          )}
        </form>

        <div>
          <h2>{user?.role === 'farmer' ? 'Best matches & open buyer requests' : 'Open buyer requests'}</h2>

          {user?.role === 'farmer' && recommendationError && (
            <p className="notice" role="status">
              Match recommendations are temporarily unavailable. You can still browse all requests below.
            </p>
          )}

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

          {rankedDemands.map((demand) => {
            const recommendation = matchByDemandId.get(demand.id);
            return (
              <article className="panel demand-panel" key={demand.id}>
                <div className="demand-match-heading">
                  <h3>{demand.crop}</h3>
                  {recommendation && (
                    <span className="match-score" title={recommendation.best_match.explanation.reasons.join(' · ')}>
                      {Math.round(recommendation.best_match.match_score)}% match
                    </span>
                  )}
                </div>
                {recommendation && (
                  <div className="match-reasons" aria-label="Why this request matches">
                    {recommendation.best_match.explanation.reasons.slice(0, 3).map((reason) => (
                      <span key={reason}>{reason}</span>
                    ))}
                  </div>
                )}
                {recommendation && (
                  <p className="collective-supply-note">
                    Your compatible listings can supply up to {recommendation.availability.farmer_supply_total} {demand.unit} together. This estimate is not reserved.
                  </p>
                )}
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

                  <label>
                    Listing to fulfil this offer
                    <select name="productId" required defaultValue="">
                      <option value="" disabled>Select an active listing</option>
                      {availableFarmerProducts.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.crop} · {product.available_quantity ?? product.quantity} {product.unit} available · {product.grade} grade
                        </option>
                      ))}
                    </select>
                  </label>

                  {availableFarmerProducts.length === 0 && (
                    <p className="notice">Create an active listing with available stock before sending an offer.</p>
                  )}

                  <div className="two">
                    <label>
                      Quantity ({demand.unit})
                      <input
                        name="quantity"
                        type="number"
                        min="0.01"
                        max={Math.max(Number(demand.requested_quantity) - Number(demand.accepted_quantity || 0), 0)}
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
                    disabled={submitting === demand.id || availableFarmerProducts.length === 0}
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
            );
          })}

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
    </>
  );
}
