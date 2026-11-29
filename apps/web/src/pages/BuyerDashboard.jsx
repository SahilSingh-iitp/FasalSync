import { useCallback, useEffect, useState } from 'react';
import {
  api,
  cancelMyDemand,
  getDemands,
  getMyDemands,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import DemandCard from '../components/buyer/DemandCard';
import DemandOffers from '../components/buyer/DemandOffers';

export default function BuyerDashboard() {
  const { user } = useAuth();
  const [demands, setDemands] = useState([]);
  const [myDemands, setMyDemands] = useState([]);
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

  return (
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
  );
}