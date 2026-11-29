import { useApi } from '../hooks/useApi';
import { getDemands } from '../services/api';
import DemandCard from '../components/buyer/DemandCard';

export default function DemandOrders() {
  const { data, loading, error } = useApi(getDemands, []);

  return (
    <section className="section">
      <span className="eyebrow">BUYER DEMAND</span>
      <h1>Open requests</h1>
      <p>See what buyers are looking for and respond with an offer.</p>

      {loading && <p>Loading requests…</p>}
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      {!loading && !error && data.length === 0 && (
        <p className="notice">There are no open requests yet.</p>
      )}

      <div className="cards">
        {data.map((item) => (
          <DemandCard key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}
