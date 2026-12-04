import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  getBuyerProductRecommendations,
  getDemandRecommendations,
  getDemands,
} from '../../services/api';
import StoreProductCard from '../buyer/StoreProductCard';

export default function PersonalizedMatches() {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [demands, setDemands] = useState([]);
  const [farmerMatches, setFarmerMatches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setProducts([]);
    setDemands([]);
    setFarmerMatches([]);
    setError('');
    if (!user || !['buyer', 'farmer'].includes(user.role)) return () => { active = false; };

    setLoading(true);
    const load = user.role === 'buyer'
      ? getBuyerProductRecommendations({ ...(user.location ? { location: user.location } : {}), limit: 3 })
        .then((results) => { if (active) setProducts(results.slice(0, 3)); })
      : Promise.all([getDemandRecommendations(), getDemands()])
        .then(([matches, openDemands]) => {
          if (active) {
            setFarmerMatches(matches.slice(0, 3));
            setDemands(openDemands);
          }
        });

    load.catch((requestError) => {
      if (active) setError(requestError.message || 'Recommendations are temporarily unavailable.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user]);

  if (!user || !['buyer', 'farmer'].includes(user.role)) return null;

  const demandById = new Map(demands.map((demand) => [demand.id, demand]));
  return (
    <section className="section personalized-matches" aria-labelledby="personalized-matches-title">
      <div className="section-head">
        <div>
          <span className="eyebrow">SMART MATCHING</span>
          <h2 id="personalized-matches-title">Best matches for you</h2>
          <p>{user.role === 'buyer'
            ? 'Produce recommendations based on your requests and location.'
            : 'Buyer requests ranked against your active listings.'}</p>
        </div>
        <Link className="text-button" to="/matches">See all matches →</Link>
      </div>

      {loading && <p className="notice" role="status">Finding your best matches…</p>}
      {error && <p className="notice" role="status">Recommendations are temporarily unavailable. <Link to="/matches">Try again</Link></p>}

      {!loading && !error && user.role === 'buyer' && products.length === 0 && (
        <div className="panel personalized-empty">
          <p>Post a produce request to get matches tailored to your quantity, grade, and price.</p>
          <Link className="btn" to="/buyer">Create a request</Link>
        </div>
      )}
      {!loading && !error && user.role === 'buyer' && products.length > 0 && (
        <div className="cards store-grid">
          {products.map((match) => <div className="personalized-product" key={match.product_id}>
            <StoreProductCard item={match.product} recommendation={match} />
            <p className="personalized-reason">{match.explanation?.reasons?.slice(0, 2).join(' · ') || 'Recommended for your marketplace search'}</p>
          </div>)}
        </div>
      )}

      {!loading && !error && user.role === 'farmer' && farmerMatches.length === 0 && (
        <div className="panel personalized-empty"><p>No close request matches yet. Keep your listings current and check again as buyers post.</p><Link className="btn" to="/farmer">Manage listings</Link></div>
      )}
      {!loading && !error && user.role === 'farmer' && farmerMatches.length > 0 && (
        <div className="personalized-demand-grid">
          {farmerMatches.map((match) => {
            const demand = demandById.get(match.demand_id);
            if (!demand) return null;
            return <article className="panel personalized-demand" key={match.demand_id}>
              <div className="personalized-demand-heading"><span className="eyebrow">BUYER REQUEST</span><b className="match-score">{Math.round(match.match_score)}% match</b></div>
              <h3>{demand.crop}</h3>
              <p>{Number(demand.requested_quantity) - Number(demand.accepted_quantity || 0)} {demand.unit} still needed · {demand.grade} grade</p>
              <p className="personalized-reason">{match.explanation?.reasons?.slice(0, 2).join(' · ')}</p>
              <Link className="text-button" to="/matches">Review this request →</Link>
            </article>;
          })}
        </div>
      )}
    </section>
  );
}
