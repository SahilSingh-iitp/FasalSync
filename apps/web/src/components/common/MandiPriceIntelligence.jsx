import { useState } from 'react';
import { getMandiPrices } from '../../services/api';

export default function MandiPriceIntelligence() {
  const [filters, setFilters] = useState({ crop: '', state: '', district: '', market: '', fromDate: '', toDate: '', offerPrice: '' });
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const change = (event) => setFilters((current) => ({ ...current, [event.target.name]: event.target.value }));
  async function load(event) {
    event.preventDefault(); setLoading(true); setError('');
    try { setData(await getMandiPrices(filters)); }
    catch (err) { setData(null); setError(err.message); }
    finally { setLoading(false); }
  }

  return (
    <section className="intelligence-panel mandi-intelligence" aria-labelledby="mandi-title">
      <div className="intelligence-heading"><div><span className="eyebrow">MARKET BENCHMARKS</span><h2 id="mandi-title">Mandi price intelligence</h2>
        <p>Compare reported wholesale prices in ₹ per quintal. Enter your offer in ₹ per quintal for a like-for-like benchmark.</p></div><span className="intelligence-icon" aria-hidden="true">₹</span></div>
      <form className="mandi-filter-grid" onSubmit={load}>
        <label>Commodity <input name="crop" value={filters.crop} onChange={change} required placeholder="e.g. Wheat" /></label>
        <label>State <input name="state" value={filters.state} onChange={change} placeholder="Optional" /></label>
        <label>District <input name="district" value={filters.district} onChange={change} placeholder="Optional" /></label>
        <label>Market <input name="market" value={filters.market} onChange={change} placeholder="Optional" /></label>
        <label>From date <input type="date" name="fromDate" value={filters.fromDate} onChange={change} /></label>
        <label>To date <input type="date" name="toDate" value={filters.toDate} onChange={change} /></label>
        <label>Your offer (₹/quintal) <input type="number" min="0" step="0.01" name="offerPrice" value={filters.offerPrice} onChange={change} placeholder="Optional comparison" /></label>
        <button className="btn" disabled={loading}>{loading ? 'Searching…' : 'Compare markets'}</button>
      </form>
      {error && <p className="notice" role="alert">{error}</p>}
      {data && <div className="mandi-results">
        {data.records.length === 0 ? <p className="notice">No matching official records were returned for these filters and dates.</p> : <>
          {data.comparison && <div className="price-comparison"><strong>Offer comparison</strong><span>Offer: ₹{data.comparison.offer_price_per_quintal.toLocaleString('en-IN')}</span><span>Average modal: ₹{data.comparison.average_modal_price_per_quintal.toLocaleString('en-IN')}</span><span>{data.comparison.difference_per_quintal >= 0 ? 'Above' : 'Below'} by ₹{Math.abs(data.comparison.difference_per_quintal).toLocaleString('en-IN')} per quintal</span><small>Compared with {data.comparison.compared_records} returned record(s), latest {data.comparison.newest_source_date}.</small></div>}
          <div className="mandi-table-wrap"><table className="mandi-table"><thead><tr><th>Date</th><th>Market / district</th><th>Min</th><th>Modal</th><th>Max</th></tr></thead><tbody>{data.records.map((row, index) => <tr key={`${row.date}-${row.market}-${index}`}><td>{row.date}</td><td><strong>{row.market}</strong><small>{row.district}, {row.state}</small></td><td>₹{row.min_price?.toLocaleString('en-IN') ?? '—'}</td><td><b>₹{row.modal_price.toLocaleString('en-IN')}</b></td><td>₹{row.max_price?.toLocaleString('en-IN') ?? '—'}</td></tr>)}</tbody></table></div>
          {data.records_truncated && <p className="intelligence-footnote">Showing up to 100 matching records because the government API limits page size.</p>}
          {(() => { const recent = data.records.filter((row) => row.date >= new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10)); if (!recent.length) return <p className="intelligence-footnote">No records from the last seven days were returned; no trend is shown.</p>; const max = Math.max(...recent.map((row) => row.modal_price)); return <div className="mandi-trend"><strong>Reported modal prices · last 7 days</strong><div className="mandi-bars">{recent.map((row, index) => <div key={`${row.date}-${row.market}-${index}`} title={`${row.date} ${row.market}: ₹${row.modal_price}/quintal`}><i style={{ height: `${Math.max(8, (row.modal_price / max) * 86)}px` }} /><small>{row.date.slice(5)}</small></div>)}</div><small>Values shown only for dates returned by the source. Multiple markets may share a date.</small></div>; })()}
        </>}
        <p className="intelligence-footnote">{data.unit_note}</p>
        <p className="data-provenance">Source: <a href={data.source.url} target="_blank" rel="noreferrer">{data.source.name}</a>{data.source.updated_at ? ` · Latest returned date ${data.source.updated_at}` : ''}</p>
      </div>}
    </section>
  );
}
