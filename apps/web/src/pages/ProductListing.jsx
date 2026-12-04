import { useEffect, useMemo, useState } from 'react';
import { useApi } from '../hooks/useApi';
import { getBuyerProductRecommendations, getProducts } from '../services/api';
import { useAuth } from '../context/AuthContext';
import StoreProductCard from '../components/buyer/StoreProductCard';

export default function ProductListing() {
  const { user } = useAuth();
  const { data, loading, error } = useApi(getProducts, []);
  const [recommendations, setRecommendations] = useState([]);
  const [recommendationError, setRecommendationError] = useState('');
  const [crop, setCrop] = useState('');
  const [location, setLocation] = useState('');
  const [unit, setUnit] = useState('all');
  const [sort, setSort] = useState('recommended');

  useEffect(() => {
    if (user?.role !== 'buyer') {
      setRecommendations([]);
      setRecommendationError('');
      return undefined;
    }

    let active = true;
    const timer = window.setTimeout(() => {
      getBuyerProductRecommendations({
        crop: crop.trim(),
        location: location.trim(),
        unit: unit === 'all' ? '' : unit,
      }).then((results) => {
        if (active) {
          setRecommendations(results);
          setRecommendationError('');
        }
      }).catch((err) => {
        if (active) {
          setRecommendations([]);
          setRecommendationError(err.message);
        }
      });
    }, 300);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [user, crop, location, unit]);

  const recommendationById = useMemo(
    () => new Map(recommendations.map((item) => [item.product_id, item])),
    [recommendations],
  );

  const filteredProducts = useMemo(() => {
    const cropQuery = crop.trim().toLocaleLowerCase();
    const locationQuery = location.trim().toLocaleLowerCase();

    const result = data.filter((product) => {
      const matchesCrop = product.crop.toLocaleLowerCase().includes(cropQuery);
      const matchesLocation = product.location
        .toLocaleLowerCase()
        .includes(locationQuery);
      const matchesUnit = unit === 'all' || product.unit === unit;
      return matchesCrop && matchesLocation && matchesUnit;
    });

    if (sort === 'price-low') {
      result.sort((a, b) => Number(a.price_per_unit) - Number(b.price_per_unit));
    } else if (sort === 'price-high') {
      result.sort((a, b) => Number(b.price_per_unit) - Number(a.price_per_unit));
    } else if (sort === 'recommended') {
      result.sort((a, b) =>
        (recommendationById.get(b.id)?.match_score ?? -1)
        - (recommendationById.get(a.id)?.match_score ?? -1));
    }

    return result;
  }, [data, crop, location, unit, sort, recommendationById]);

  function clearFilters() {
    setCrop('');
    setLocation('');
    setUnit('all');
    setSort('recommended');
  }

  return (
    <section className="section">
      <span className="eyebrow">FARM DIRECT</span>
      <h1>Browse fresh produce</h1>
      <p>Find available produce by crop, unit, or delivery location.</p>

      <div className="panel filter-panel">
        <div className="filter-grid">
          <label>
            Crop
            <input
              value={crop}
              onChange={(event) => setCrop(event.target.value)}
              placeholder="Search crops"
            />
          </label>

          <label>
            Location
            <input
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              placeholder="Search village or district"
            />
          </label>

          <label>
            Unit
            <select value={unit} onChange={(event) => setUnit(event.target.value)}>
              <option value="all">All units</option>
              <option value="kg">Kilograms</option>
              <option value="quintal">Quintals</option>
              <option value="tonne">Tonnes</option>
            </select>
          </label>

          <label>
            Sort by
            <select value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="newest">Newest</option>
              <option value="recommended">Recommended for you</option>
              <option value="price-low">Price: low to high</option>
              <option value="price-high">Price: high to low</option>
            </select>
          </label>
        </div>

        <div className="filter-summary">
          <span>
            {loading
              ? 'Loading listings…'
              : `${filteredProducts.length} ${filteredProducts.length === 1 ? 'listing' : 'listings'}`}
          </span>
          <button className="text-button" type="button" onClick={clearFilters}>
            Clear filters
          </button>
        </div>
      </div>

      {error && (
        <p className="notice" role="alert">
          Could not load produce listings: {error}
        </p>
      )}

      {user?.role === 'buyer' && recommendationError && (
        <p className="notice" role="status">
          Recommendations are temporarily unavailable. You can still browse and filter all active listings.
        </p>
      )}

      {user?.role === 'buyer' && recommendations.length > 0 && (
        <p className="recommendation-intro">Ranked against your open requests and selected browse filters. Scores are advisory.</p>
      )}

      {!loading && !error && filteredProducts.length === 0 && (
        <p className="notice">No listings match those filters. Try a broader search.</p>
      )}

      <div className="cards">
        {filteredProducts.map((product) => (
          <StoreProductCard
            key={product.id}
            item={product}
            recommendation={recommendationById.get(product.id)}
          />
        ))}
      </div>
    </section>
  );
}
