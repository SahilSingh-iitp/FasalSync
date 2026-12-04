import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  getBuyerProductRecommendations,
  getDemandRecommendations,
  getDemands,
  getFarmerRecommendations,
  getMyDemands,
} from '../services/api';
import StoreProductCard from '../components/buyer/StoreProductCard';

const scoreLabels = {
  product_compatibility: 'Produce fit',
  crop_compatibility: 'Produce fit',
  quantity_fit: 'Quantity fit',
  quality_fit: 'Grade fit',
  quality: 'Grade fit',
  price_fit: 'Price fit',
  price: 'Price fit',
  distance_fit: 'Distance fit',
  distance: 'Location fit',
  delivery_fit: 'Delivery fit',
  delivery: 'Delivery fit',
  preference_fit: 'Preference fit',
  preference: 'Preference fit',
};

function MatchDetails({ scores = {}, explanation = {} }) {
  const criteria = Object.entries(scores).filter(([, score]) => score != null);
  const limitations = explanation.limitations || [];

  return (
    <details className="match-details">
      <summary>Why this match?</summary>
      {explanation.reasons?.length > 0 && (
        <ul>
          {explanation.reasons.slice(0, 4).map((reason) => <li key={reason}>{reason}</li>)}
        </ul>
      )}
      {criteria.length > 0 && (
        <div className="match-factor-list" aria-label="Match factors">
          {criteria.map(([key, value]) => (
            <span key={key}>{scoreLabels[key] || key.replaceAll('_', ' ')}: {Math.round(Number(value) * 100)}%</span>
          ))}
        </div>
      )}
      {limitations.length > 0 && (
        <p className="match-limitations">Limits: {limitations.slice(0, 2).join(' · ')}</p>
      )}
    </details>
  );
}

export default function Matches() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [demands, setDemands] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [productRecommendations, setProductRecommendations] = useState([]);

  useEffect(() => {
    let active = true;
    setRecommendations([]);
    setProductRecommendations([]);
    setError('');

    if (user?.role !== 'buyer' && user?.role !== 'farmer') {
      setLoading(false);
      return () => { active = false; };
    }

    setLoading(true);
    const load = user.role === 'buyer'
      ? Promise.all([getMyDemands(), getFarmerRecommendations(), getBuyerProductRecommendations()])
        .then(([myDemands, farmers, products]) => {
          if (!active) return;
          setDemands(myDemands);
          setRecommendations(farmers);
          setProductRecommendations(products);
        })
      : Promise.all([getDemands(), getDemandRecommendations()])
        .then(([openDemands, matches]) => {
          if (!active) return;
          setDemands(openDemands);
          setRecommendations(matches);
        });

    load.catch((err) => {
      if (active) setError(err.message || 'Could not load matches right now.');
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => { active = false; };
  }, [user]);

  const demandById = useMemo(
    () => new Map(demands.map((demand) => [demand.id, demand])),
    [demands],
  );

  if (!user) {
    return (
      <section className="section matches-page">
        <span className="eyebrow">SMART MATCHING</span>
        <h1>Find the right farm to table match.</h1>
        <p>Sign in as a buyer or farmer to see recommendations based on produce, quantity, grade, price, and location.</p>
        <div className="actions">
          <Link className="btn" to="/login">Sign in</Link>
          <Link className="btn secondary" to="/register">Create an account</Link>
        </div>
      </section>
    );
  }

  if (user.role !== 'buyer' && user.role !== 'farmer') {
    return (
      <section className="section matches-page">
        <span className="eyebrow">SMART MATCHING</span>
        <h1>Matches are for buyers and farmers.</h1>
        <p>Use a buyer or farmer account to get recommendations for active marketplace requests and listings.</p>
      </section>
    );
  }

  return (
    <section className="section matches-page">
      <span className="eyebrow">SMART MATCHING</span>
      <h1>{user.role === 'buyer' ? 'Recommended farms and produce' : 'Buyer requests that fit your harvest'}</h1>
      <p className="matches-lede">
        {user.role === 'buyer'
          ? 'We rank active listings and farmers against your open requests. Scores explain fit; availability can change until an offer is accepted.'
          : 'We rank open buyer requests against your active listings, using crop, quantity, grade, price, and location signals. Recommendations are advisory.'}
      </p>

      {loading && <p className="notice">Finding current matches…</p>}
      {error && <p className="notice" role="alert">{error}</p>}

      {user.role === 'buyer' && !loading && !error && demands.length === 0 && (
        <div className="panel matches-empty">
          <h2>Post a request to get tailored matches</h2>
          <p>Tell farmers what produce, quantity, and grade you need. We’ll recommend compatible farms and listings.</p>
          <Link className="btn" to="/buyer">Post a buyer request</Link>
        </div>
      )}

      {user.role === 'buyer' && demands.length > 0 && (
        <>
          <div className="section-head matches-section-heading">
            <h2>Farmers for your requests</h2>
            <Link className="text-button" to="/buyer">Manage requests</Link>
          </div>
          {recommendations.map((group) => {
            const demand = demandById.get(group.demand_id);
            const farmers = group.recommendations || [];
            return (
              <article className="panel matches-demand-panel" key={group.demand_id}>
                <div className="demand-match-heading">
                  <div>
                    <span className="eyebrow">YOUR REQUEST</span>
                    <h3>{demand?.crop || 'Produce request'}</h3>
                  </div>
                  {demand && <span className="matches-demand-quantity">{demand.requested_quantity} {demand.unit}</span>}
                </div>
                {farmers.length === 0 ? (
                  <p className="recommendation-empty">No compatible farms are available for this request yet.</p>
                ) : farmers.map((farmer) => {
                  const product = farmer.best_match?.product;
                  if (!product) return null;
                  return (
                    <div className="recommendation-row" key={farmer.candidate_id}>
                      <div>
                        <strong>{product.farmer_name || 'Local farmer'} · {product.crop}</strong>
                        <span>{farmer.availability.available_quantity} {farmer.availability.unit} available</span>
                        <small>{farmer.explanation.reasons.slice(0, 2).join(' · ')}</small>
                        <MatchDetails scores={farmer.criterion_scores} explanation={farmer.explanation} />
                      </div>
                      <div className="recommendation-actions">
                        <b className="match-score">{Math.round(farmer.match_score)}% match</b>
                        <Link className="text-button" to={`/products/${farmer.product_id}`}>View listing</Link>
                      </div>
                    </div>
                  );
                })}
              </article>
            );
          })}

          <div className="section-head matches-section-heading">
            <h2>Recommended listings</h2>
            <Link className="text-button" to="/products">Browse all produce</Link>
          </div>
          {productRecommendations.length > 0 ? (
            <div className="cards store-grid">
              {productRecommendations.map((match) => (
                <div className="matches-recommended-product" key={match.product_id}>
                  <StoreProductCard item={match.product} recommendation={match} />
                  <MatchDetails scores={match.criterion_scores} explanation={match.explanation} />
                </div>
              ))}
            </div>
          ) : (
            <p className="notice">No listing recommendations yet. Browse produce or check back when more matching stock is available.</p>
          )}
        </>
      )}

      {user.role === 'farmer' && !loading && !error && recommendations.length === 0 && (
        <div className="panel matches-empty">
          <h2>No suitable requests yet</h2>
          <p>Keep your active listings up to date. New buyer requests will appear here when they fit your produce.</p>
          <Link className="btn" to="/farmer">Manage listings</Link>
        </div>
      )}

      {user.role === 'farmer' && recommendations.length > 0 && (
        <div className="matches-results">
          {recommendations.map((match) => {
            const demand = demandById.get(match.demand_id);
            if (!demand) return null;
            return (
              <article className="panel matches-demand-panel" key={match.demand_id}>
                <div className="demand-match-heading">
                  <div>
                    <span className="eyebrow">BUYER REQUEST</span>
                    <h3>{demand.crop}</h3>
                  </div>
                  <span className="match-score">{Math.round(match.match_score)}% match</span>
                </div>
                <div className="match-reasons">
                  {match.explanation.reasons.slice(0, 3).map((reason) => <span key={reason}>{reason}</span>)}
                </div>
                <MatchDetails scores={match.criterion_scores} explanation={match.explanation} />
                <p>{demand.requested_quantity - Number(demand.accepted_quantity || 0)} {demand.unit} still needed · Grade {demand.grade} · {demand.delivery_location}</p>
                <p className="collective-supply-note">Your compatible listings may supply up to {match.availability.farmer_supply_total} {match.availability.unit}. This estimate is not reserved.</p>
                <Link className="btn" to="/farmer">Respond to request</Link>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
