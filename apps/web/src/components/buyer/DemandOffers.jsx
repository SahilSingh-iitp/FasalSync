import { useState } from 'react';
import {
  acceptDemandOffer,
  getDemandOffers,
} from '../../services/api';

export default function DemandOffers({ demand, onAccepted }) {
  const [offers, setOffers] = useState([]);
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [acceptingId, setAcceptingId] = useState('');

  async function handleViewOffers() {
    setVisible(true);
    setLoading(true);
    setError('');

    try {
      const demandOffers = await getDemandOffers(demand.id);
      setOffers(demandOffers);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleAccept(offerId) {
    setAcceptingId(offerId);
    setError('');

    try {
      await acceptDemandOffer(offerId);

      setOffers((currentOffers) =>
        currentOffers.map((offer) =>
          offer.id === offerId
            ? { ...offer, status: 'accepted' }
            : offer,
        ),
      );

      if (onAccepted) {
        await onAccepted();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setAcceptingId('');
    }
  }

  return (
    <div className="demand-offers">
      {!visible && (
        <button
          className="text-button"
          type="button"
          onClick={handleViewOffers}
        >
          View offers
        </button>
      )}

      {visible && (
        <section aria-label={`Offers for ${demand.crop}`}>
          <div className="offers-heading">
            <h4>Farmer offers</h4>

            <button
              className="text-button"
              type="button"
              onClick={handleViewOffers}
              disabled={loading}
            >
              Refresh
            </button>
          </div>

          {loading && <p>Loading offers…</p>}

          {error && (
            <p className="notice" role="alert">
              {error}
            </p>
          )}

          {!loading && !error && offers.length === 0 && (
            <p className="notice">No offers yet. Check again later.</p>
          )}

          {offers.map((offer) => (
            <article className="offer-card" key={offer.id}>
              <p>
                <strong>Quantity:</strong> {offer.offered_quantity}{' '}
                {demand.unit}
              </p>

              <p>
                <strong>Price:</strong> ₹{offer.price_per_unit} / {demand.unit}
              </p>

              {offer.message && <p>{offer.message}</p>}

              <p className="offer-status">Status: {offer.status}</p>

              {offer.status === 'pending' &&
                demand.status !== 'fulfilled' && (
                  <button
                    className="btn"
                    type="button"
                    disabled={acceptingId === offer.id}
                    onClick={() => handleAccept(offer.id)}
                  >
                    {acceptingId === offer.id
                      ? 'Accepting…'
                      : 'Accept offer'}
                  </button>
                )}
            </article>
          ))}
        </section>
      )}
    </div>
  );
}