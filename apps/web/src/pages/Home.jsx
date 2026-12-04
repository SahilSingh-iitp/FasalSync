import { Link } from 'react-router-dom';
import { useApi } from '../hooks/useApi';
import { getProducts } from '../services/api';
import StoreProductCard from '../components/buyer/StoreProductCard';
import StorefrontCarousel from '../components/common/StorefrontCarousel';
import PersonalizedMatches from '../components/common/PersonalizedMatches';

const departments = [
  { icon: '🥭', title: 'Seasonal fruit', subtitle: 'Picked at peak ripeness' },
  { icon: '🥬', title: 'Everyday vegetables', subtitle: 'Fresh from nearby farms' },
  { icon: '🌾', title: 'Grains & staples', subtitle: 'Good food, grown well' },
  { icon: '🌿', title: 'Leafy greens', subtitle: 'Harvested for your table' },
];

export default function Home() {
  const { data, loading, error } = useApi(getProducts, []);

  return (
    <>
      <StorefrontCarousel />
      <PersonalizedMatches />

      <section className="department-strip" aria-label="Shop by department">
        {departments.map((department) => (
          <Link className="department-tile" to="/products" key={department.title}>
            <span className="department-icon">{department.icon}</span>
            <span><strong>{department.title}</strong><small>{department.subtitle}</small></span>
            <span className="department-arrow" aria-hidden="true">↗</span>
          </Link>
        ))}
      </section>

      <section className="section featured-section">
        <div className="featured-heading">
          <div><span className="market-kicker">IN SEASON, FROM THE SOURCE</span><h2>Fresh picks from our farmers</h2><p>Small-batch harvests. Big on freshness.</p></div>
          <Link className="all-products-link" to="/products">Shop all produce <span aria-hidden="true">→</span></Link>
        </div>

        {loading && <p>Gathering the latest harvest…</p>}
        {error && <p className="notice">Marketplace connection unavailable: {error}</p>}
        {!loading && !error && data.length === 0 && (
          <div className="empty-store"><span>🌱</span><strong>The first harvest is on its way.</strong><p>Check back soon, or join as a farmer and bring your produce to the marketplace.</p><Link className="btn" to="/farmer">Become a selling farmer</Link></div>
        )}
        <div className="cards store-grid">
          {data.slice(0, 4).map((product) => <StoreProductCard key={product.id} item={product} />)}
        </div>
      </section>

      <section className="farmer-invite">
        <div><span className="market-kicker">FOR THE PEOPLE WHO GROW</span><h2>Your harvest deserves a better marketplace.</h2><p>Meet local buyers, share what’s in season, and sell on your terms.</p></div>
        <Link className="btn market-invite-button" to="/farmer">Bring your harvest <span aria-hidden="true">→</span></Link>
      </section>

    </>
  );
}
