import { Link } from 'react-router-dom';
import { useApi } from '../hooks/useApi';
import { getProducts } from '../services/api';
import StoreProductCard from '../components/buyer/StoreProductCard';
import AssistantPanel from '../components/ai-assistant/AssistantPanel';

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
      <section className="market-hero">
        <div className="market-hero-copy">
          <span className="market-kicker">GOOD FOOD, CLOSER TO HOME</span>
          <h1>From our farms<br />to your <em>table.</em></h1>
          <p>Shop seasonal produce directly from the people who grow it. Fresh picks, fair prices, and a more personal way to fill your basket.</p>
          <div className="actions">
            <Link className="btn market-primary" to="/products">Shop fresh produce <span aria-hidden="true">→</span></Link>
            <Link className="market-farmer-link" to="/farmer">I grow for my community</Link>
          </div>
          <div className="market-proof"><span>✳</span> Farmer-grown · Harvest-led · Community-first</div>
        </div>
        <div className="market-hero-art" aria-label="Fresh vegetables and produce">
          <div className="market-art-circle market-art-back" />
          <div className="market-art-circle market-art-front" />
          <span className="market-art-emoji">🥬</span>
          <span className="market-art-tomato">🍅</span>
          <span className="market-art-mango">🥭</span>
          <div className="market-art-note"><span>Fresh this week</span><strong>Good things are growing.</strong></div>
        </div>
      </section>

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
          <div><span className="market-kicker">THE GOOD STUFF, RIGHT NOW</span><h2>Fresh picks from our farmers</h2><p>Small-batch harvests. Big on freshness.</p></div>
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
        <div><span className="market-kicker">GROW WITH US</span><h2>Your harvest deserves a better marketplace.</h2><p>Meet local buyers, share what’s in season, and sell on your terms.</p></div>
        <Link className="btn market-invite-button" to="/farmer">Start selling <span aria-hidden="true">→</span></Link>
      </section>

      <AssistantPanel />
    </>
  );
}
