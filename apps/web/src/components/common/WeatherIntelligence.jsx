import { useState } from 'react';
import { getWeatherForecast } from '../../services/api';

function dateLabel(value) {
  if (!value) return '—';
  return new Date(`${value}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export default function WeatherIntelligence({ initialLocation = '' }) {
  const [location, setLocation] = useState(initialLocation);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function load(event) {
    event?.preventDefault();
    setLoading(true);
    setError('');
    try { setData(await getWeatherForecast(location)); }
    catch (err) { setData(null); setError(err.message); }
    finally { setLoading(false); }
  }

  return (
    <section className="intelligence-panel weather-intelligence" aria-labelledby="weather-title">
      <div className="intelligence-heading">
        <div><span className="eyebrow">FIELD CONDITIONS</span><h2 id="weather-title">Weather forecast</h2>
          <p>Check conditions for a town or district before planning field work.</p></div>
        <span className="intelligence-icon" aria-hidden="true">☀</span>
      </div>
      <form className="intelligence-search" onSubmit={load}>
        <label>Location
          <input value={location} onChange={(event) => setLocation(event.target.value)} required minLength="2" maxLength="160" placeholder="e.g. Nashik, Maharashtra" />
        </label>
        <button className="btn" disabled={loading}>{loading ? 'Checking…' : 'View forecast'}</button>
      </form>
      {error && <p className="notice" role="alert">{error}</p>}
      {data && <div className="weather-results">
        <div className="weather-now"><div><strong>{data.location.name}</strong><small>Current conditions</small></div>
          {data.current?.temperature_c != null ? <b>{Math.round(data.current.temperature_c)}°C</b> : <small>Current reading unavailable</small>}
          {data.current && <div className="weather-metrics"><span>Humidity <b>{data.current.humidity_percent ?? '—'}%</b></span><span>Precipitation <b>{data.current.precipitation_mm ?? '—'} mm</b></span><span>Wind <b>{data.current.wind_kmh ?? '—'} km/h</b></span></div>}
        </div>
        <div className="forecast-grid">{data.forecast.map((day, index) => <article className="forecast-day" key={`${day.date || index}-${index}`}>
          <strong>{day.date ? dateLabel(day.date) : (index === 0 ? 'Today' : `Day ${index + 1}`)}</strong>
          <b>{day.min_c != null || day.max_c != null ? `${day.min_c ?? '—'}° / ${day.max_c ?? '—'}°` : '—'}</b>
          {day.precipitation_probability_percent != null && <small>Rain chance {day.precipitation_probability_percent}%</small>}
          {day.precipitation_mm != null && <small>{day.precipitation_mm} mm rain</small>}
        </article>)}</div>
        {data.alerts?.length ? <div className="weather-alerts"><strong>Official IMD district warnings</strong>{data.alerts.map((alert, index) => <p key={index}>Day {alert.day}: warning code {alert.code}{alert.severity ? ` · severity ${alert.severity}` : ''}</p>)}</div> : <p className="intelligence-footnote">{data.source.name === 'India Meteorological Department (IMD)' ? 'No active district warning was returned by IMD for the mapped location.' : 'No official alert feed is available for this location from the selected forecast provider.'}</p>}
        <p className="intelligence-footnote">{data.advisory_note}</p>
        <p className="data-provenance">Source: <a href={data.source.url} target="_blank" rel="noreferrer">{data.source.name}</a>{data.source.updated_at ? ` · Updated ${data.source.updated_at}` : ''}</p>
      </div>}
    </section>
  );
}
