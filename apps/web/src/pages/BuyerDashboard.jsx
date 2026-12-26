import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  api,
  cancelMyDemand,
  getDemands,
  getFarmerRecommendations,
  getMyDemands,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import DemandCard from '../components/buyer/DemandCard';
import DemandOffers from '../components/buyer/DemandOffers';
import StorefrontCarousel from '../components/common/StorefrontCarousel';
import PersonalizedMatches from '../components/common/PersonalizedMatches';
import MandiPriceIntelligence from '../components/common/MandiPriceIntelligence';

export default function BuyerDashboard() {
  const { user } = useAuth();
  const [demands, setDemands] = useState([]);
  const [myDemands, setMyDemands] = useState([]);
  const [farmerRecommendations, setFarmerRecommendations] = useState([]);
  const [recommendationError, setRecommendationError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const refreshDemands = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [board, mine] = await Promise.all([
        getDemands(),
        user?.role === 'buyer' ? getMyDemands() : Promise.resolve([]),
      ]);

      setDemands(board);
      setMyDemands(mine);
      if (user?.role === 'buyer') {
        try {
          setFarmerRecommendations(await getFarmerRecommendations());
          setRecommendationError('');
        } catch (recommendationErr) {
          setFarmerRecommendations([]);
          setRecommendationError(recommendationErr.message);
        }
      } else {
        setFarmerRecommendations([]);
        setRecommendationError('');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refreshDemands();
  }, [refreshDemands]);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage('');
    setSubmitting(true);

    const form = event.currentTarget;
    const values = new FormData(form);
    const maxPrice = values.get('maxPrice');

    try {
      await api('/api/demands', {
        method: 'POST',
        body: JSON.stringify({
          crop: values.get('crop'),
          requestedQuantity: Number(values.get('quantity')),
          unit: values.get('unit'),
          grade: values.get('grade'),
          deliveryLocation: values.get('location'),
          maxPricePerUnit:
            maxPrice === '' ? undefined : Number(maxPrice),
          requiredBy: values.get('requiredBy') || undefined,
          allowPartial: values.get('allowPartial') === 'on',
        }),
      });

      form.reset();
      setMessage('Your demand is live on the board.');
      await refreshDemands();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel(demandId) {
    setCancellingId(demandId);
    setActionMessage('');

    try {
      await cancelMyDemand(demandId);
      setActionMessage('Request cancelled.');
      await refreshDemands();
    } catch (err) {
      setActionMessage(err.message);
    } finally {
      setCancellingId('');
    }
  }

  const otherDemands = demands.filter(
    (demand) => demand.buyer_id !== user?.id,
  );
  const farmersByDemandId = new Map(
    farmerRecommendations.map((item) => [item.demand_id, item.recommendations]),
  );

  return (
    <>
    <StorefrontCarousel variant="buyer" />
    <PersonalizedMatches />
    <section className="section intelligence-section" aria-label="Mandi market price comparison">
      <MandiPriceIntelligence />
    </section>
    <section className="section">
      <span className="eyebrow">BUYER SPACE</span>
      <h1>Find the supply you need.</h1>
      <p>Post what you need and let nearby farmers respond with offers.</p>

      <div className="dashboard-grid">
        <form className="panel form" onSubmit={handleSubmit}>
          <h2>Post a demand</h2>

          {user?.role === 'buyer' ? (
            <>
              <label>
                Produce
                <input
                  name="crop"
                  required
                  maxLength="100"
                  placeholder="e.g. Tomatoes"
                />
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
                  <input name="grade" defaultValue="standard" required />
                </label>

                <label>
                  Max price per unit (₹)
                  <input
                    name="maxPrice"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Optional"
                  />
                </label>
              </div>

              <label>
                Delivery location
                <input
                  name="location"
                  required
                  placeholder="Village, district or town"
                />
              </label>

              <label>
                Needed by
                <input
                  name="requiredBy"
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                />
              </label>

              <label className="checkbox">
                <input
                  name="allowPartial"
                  type="checkbox"
                  defaultChecked
                />
                Accept fulfilment from multiple farmers
              </label>

              <button className="btn" disabled={submitting}>
                {submitting ? 'Posting…' : 'Post demand'}
              </button>
            </>
          ) : user ? (
            <p className="notice">
              Posting demands is available to buyer accounts. You are signed in
              as a {user.role}.
            </p>
          ) : (
            <p className="notice">
              Sign in with a buyer account to post a demand request.{' '}
              <a href="/login">Sign in</a> ·{' '}
              <a href="/register">Create account</a>
            </p>
          )}

          {message && (
            <p className="notice" role="status">
              {message}
            </p>
          )}
        </form>

        <div>
          {user?.role === 'buyer' && (
            <>
              <div className="section-head">
                <h2>Your open requests</h2>
                <button
                  className="text-button"
                  type="button"
                  onClick={refreshDemands}
                >
                  Refresh
                </button>
              </div>

              {loading && <p>Loading your requests…</p>}

              {!loading && !error && myDemands.length === 0 && (
                <p className="notice">
                  You haven’t posted an open request yet.
                </p>
              )}

              {myDemands.map((demand) => (
                <article className="panel demand-panel" key={demand.id}>
                  <DemandCard item={demand} />

                  <section className="recommendation-list" aria-label={`Recommended farmers for ${demand.crop}`}>
                    <h3>Farmers who may fulfil this request</h3>
                    {(farmersByDemandId.get(demand.id) || []).length === 0 ? (
                      <p className="recommendation-empty">No compatible listings found yet. You can check again later.</p>
                    ) : (farmersByDemandId.get(demand.id) || []).map((farmer) => {
                      const product = farmer.best_match.product;
                      return (
                        <article className="recommendation-row" key={farmer.candidate_id}>
                          <div>
                            <strong>{product.farmer_name || 'Farmer'}</strong>
                            <span>{product.crop} · {farmer.availability.available_quantity} {farmer.availability.unit} available</span>
                            <small>{farmer.explanation.reasons.slice(0, 2).join(' · ')}</small>
                            {farmer.explanation.limitations.length > 0 && (
                              <small className="recommendation-limitation">{farmer.explanation.limitations[0]}</small>
                            )}
                          </div>
                          <div className="recommendation-actions">
                            <b className="match-score">{Math.round(farmer.match_score)}% match</b>
                            <Link className="text-button" to={`/products/${farmer.product_id}`}>View listing</Link>
                          </div>
                        </article>
                      );
                    })}
                    {(farmersByDemandId.get(demand.id) || []).length > 0 && (
                      <p className="collective-supply-note">
                        Compatible listings show up to {farmersByDemandId.get(demand.id)[0].availability.collective_supply} {demand.unit} together{farmersByDemandId.get(demand.id)[0].availability.collectively_coverable ? ', enough to cover the remaining request.' : ', which may cover part of the request.'} This estimate is not reserved and may change.
                      </p>
                    )}
                  </section>

                  <button
                    className="text-button cancel-demand"
                    type="button"
                    disabled={cancellingId === demand.id}
                    onClick={() => handleCancel(demand.id)}
                  >
                    {cancellingId === demand.id
                      ? 'Cancelling…'
                      : 'Cancel request'}
                  </button>

                  <DemandOffers
                    demand={demand}
                    onAccepted={refreshDemands}
                  />
                </article>
              ))}

              {recommendationError && (
                <p className="notice" role="status">
                  Farmer recommendations are temporarily unavailable. Your requests and offers still work.
                </p>
              )}

              {actionMessage && (
                <p className="notice" role="status">
                  {actionMessage}
                </p>
              )}
            </>
          )}

          <div className="section-head">
            <h2>Demand board</h2>
            <button
              className="text-button"
              type="button"
              onClick={refreshDemands}
            >
              Refresh
            </button>
          </div>

          {loading && <p>Loading requests…</p>}

          {error && (
            <p className="notice" role="alert">
              {error}
            </p>
          )}

          {!loading && !error && otherDemands.length === 0 && (
            <p className="notice">
              No open requests yet. Post the first one.
            </p>
          )}

          {otherDemands.map((demand) => (
            <DemandCard key={demand.id} item={demand} />
          ))}
        </div>
      </div>
    </section>
    </>
  );
}
