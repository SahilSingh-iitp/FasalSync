import { useMemo, useState } from 'react';
import { useApi } from '../hooks/useApi';
import { getProducts } from '../services/api';
import StoreProductCard from '../components/buyer/StoreProductCard';

export default function ProductListing() {
  const { data, loading, error } = useApi(getProducts, []);
  const [crop, setCrop] = useState('');
  const [location, setLocation] = useState('');
  const [unit, setUnit] = useState('all');
  const [sort, setSort] = useState('newest');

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
    }

    return result;
  }, [data, crop, location, unit, sort]);

  function clearFilters() {
    setCrop('');
    setLocation('');
    setUnit('all');
    setSort('newest');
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

      {!loading && !error && filteredProducts.length === 0 && (
        <p className="notice">No listings match those filters. Try a broader search.</p>
      )}

      <div className="cards">
        {filteredProducts.map((product) => (
          <StoreProductCard key={product.id} item={product} />
        ))}
      </div>
    </section>
  );
}
