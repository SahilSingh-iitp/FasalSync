import { env } from '../config/env.js';
import { cached } from './intelligenceCache.js';

const TTL_MS = 30 * 60 * 1000;

function serviceError(status, message) {
  const error = new Error(message);
  error.status = status;
  error.expose = true;
  return error;
}

async function getJson(url, headers = {}) {
  let response;
  try {
    response = await fetch(url, { headers, signal: AbortSignal.timeout(8000) });
  } catch {
    throw serviceError(503, 'Weather data is temporarily unavailable. Please try again later.');
  }
  if (!response.ok) {
    throw serviceError(response.status === 401 || response.status === 403 ? 503 : 502,
      'The weather provider could not return data for this location.');
  }
  try { return await response.json(); } catch {
    throw serviceError(502, 'The weather provider returned an invalid response.');
  }
}

async function fromOpenMeteo(location) {
  const geocode = new URL(env.openMeteoGeocodingUrl);
  geocode.searchParams.set('name', location);
  geocode.searchParams.set('count', '1');
  geocode.searchParams.set('language', 'en');
  geocode.searchParams.set('format', 'json');
  const found = await getJson(geocode);
  const place = found.results?.[0];
  if (!place) throw serviceError(404, 'No weather location matched that search. Try a nearby town or district.');

  const forecast = new URL(`${env.openMeteoBaseUrl}/forecast`);
  forecast.searchParams.set('latitude', String(place.latitude));
  forecast.searchParams.set('longitude', String(place.longitude));
  forecast.searchParams.set('timezone', 'auto');
  forecast.searchParams.set('forecast_days', '7');
  forecast.searchParams.set('current', 'temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m');
  forecast.searchParams.set('daily', 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max');
  const data = await getJson(forecast);
  const daily = data.daily || {};
  return {
    location: { name: [place.name, place.admin1, place.country].filter(Boolean).join(', '), latitude: place.latitude, longitude: place.longitude },
    current: data.current ? {
      observed_at: data.current.time,
      temperature_c: data.current.temperature_2m,
      humidity_percent: data.current.relative_humidity_2m,
      precipitation_mm: data.current.precipitation,
      wind_kmh: data.current.wind_speed_10m,
      weather_code: data.current.weather_code,
    } : null,
    forecast: (daily.time || []).map((date, index) => ({
      date,
      min_c: daily.temperature_2m_min?.[index] ?? null,
      max_c: daily.temperature_2m_max?.[index] ?? null,
      precipitation_probability_percent: daily.precipitation_probability_max?.[index] ?? null,
      precipitation_mm: daily.precipitation_sum?.[index] ?? null,
      max_wind_kmh: daily.wind_speed_10m_max?.[index] ?? null,
      weather_code: daily.weather_code?.[index] ?? null,
    })),
    alerts: [],
    advisory_note: 'Forecast indicators are not crop-specific instructions. Check local advisories before spraying, irrigation, or harvest decisions.',
    source: { name: 'Open-Meteo', url: 'https://open-meteo.com/en/docs', attribution: 'Weather data by Open-Meteo', updated_at: data.current?.time || data.daily?.time?.[0] || null },
  };
}

async function fromImd(location) {
  const headers = env.imdApiToken ? { Authorization: `Bearer ${env.imdApiToken}` } : {};
  const mapping = await getJson(`${env.imdApiBaseUrl}/cityforecast_mapping`, headers);
  const stations = Array.isArray(mapping) ? mapping : mapping.data || mapping.records || [];
  const normalized = location.toLocaleLowerCase();
  const station = stations.find((item) => [item.city, item.name, item.station_name, item.Station_Name, item.district]
    .some((value) => typeof value === 'string' && value.toLocaleLowerCase().includes(normalized)));
  const id = station?.id || station?.city_id || station?.station_id || station?.Station_Code;
  if (!id) throw serviceError(404, 'IMD has no mapped forecast station for that place. Try a nearby city.');
  const data = await getJson(`${env.imdApiBaseUrl}/cityforecast?id=${encodeURIComponent(id)}`, headers);
  const row = Array.isArray(data) ? data[0] : data.data?.[0] || data;
  const forecast = Array.from({ length: 7 }, (_, index) => {
    const day = `Day_${index + 1}`;
    return { date: index === 0 ? row.Date : null,
      min_c: index === 0 ? row.Todays_Forecast_Min_temp ?? null : row[`${day}_Min_temp`] ?? null,
      max_c: index === 0 ? row.Todays_Forecast_Max_Temp ?? null : row[`${day}_Max_Temp`] ?? null,
      description: index === 0 ? row.Todays_Forecast ?? null : row[`${day}_Forecast`] ?? null };
  }).filter((day) => day.min_c != null || day.max_c != null || day.description);
  let alerts = [];
  try {
    const warningPayload = await getJson(`${env.imdApiBaseUrl}/districtwarning`, headers);
    const warningRows = Array.isArray(warningPayload) ? warningPayload : warningPayload.data || warningPayload.records || [];
    const district = station.district || station.District || station.district_name || '';
    const warning = warningRows.find((item) => district && String(item.District || item.district || '').toLocaleLowerCase() === String(district).toLocaleLowerCase());
    if (warning) alerts = [1, 2, 3, 4, 5].map((day) => ({
      day, code: warning[`Day_${day}`], severity: warning[`Day${day}_Color`],
    })).filter((item) => item.code && String(item.code) !== '1');
  } catch { /* Forecast remains useful when the optional district-warning feed is unavailable. */ }
  return {
    location: { name: row.Station_Name || location, station: row.Station_Name || null },
    current: null,
    forecast,
    alerts,
    advisory_note: 'Forecast indicators are not crop-specific instructions. Check local advisories before spraying, irrigation, or harvest decisions.',
    source: { name: 'India Meteorological Department (IMD)', url: 'https://api.imd.gov.in/public/api_reference.html', attribution: 'Source: India Meteorological Department', updated_at: row.Date || null },
  };
}

export function getWeatherForecast(location) {
  const normalized = location.trim().replace(/\s+/g, ' ');
  const provider = env.imdApiToken ? 'imd' : 'open-meteo';
  return cached(`weather:${provider}:${normalized.toLocaleLowerCase()}`, TTL_MS,
    () => provider === 'imd' ? fromImd(normalized) : fromOpenMeteo(normalized));
}

export function weatherProviderStatus() {
  return { provider: env.imdApiToken ? 'IMD' : 'Open-Meteo', imd_configured: Boolean(env.imdApiToken) };
}
