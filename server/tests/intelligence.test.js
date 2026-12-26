import test from 'node:test';
import assert from 'node:assert/strict';
import { clearIntelligenceCache, cached } from '../src/services/intelligenceCache.js';
import { env } from '../src/config/env.js';
import { getMandiPrices, compareMandiPrice } from '../src/services/mandi.service.js';
import { getWeatherForecast } from '../src/services/weather.service.js';

test('intelligence cache coalesces concurrent requests and expires values', async () => {
  clearIntelligenceCache();
  let now = 100;
  let calls = 0;
  const loader = async () => { calls += 1; return calls; };
  const [first, concurrent] = await Promise.all([
    cached('test', 50, loader, () => now), cached('test', 50, loader, () => now),
  ]);
  assert.equal(first, 1);
  assert.equal(concurrent, 1);
  assert.equal(calls, 1);
  now = 151;
  assert.equal(await cached('test', 50, loader, () => now), 2);
});

test('weather forecast resolves a place and normalizes seven-day forecast fields', async (t) => {
  clearIntelligenceCache();
  const originalFetch = global.fetch;
  const originalImdToken = env.imdApiToken;
  env.imdApiToken = '';
  t.after(() => { global.fetch = originalFetch; env.imdApiToken = originalImdToken; clearIntelligenceCache(); });
  const calls = [];
  global.fetch = async (url) => {
    calls.push(String(url));
    if (String(url).includes('geocoding-api')) return { ok: true, json: async () => ({ results: [{ name: 'Nashik', admin1: 'Maharashtra', country: 'India', latitude: 19.99, longitude: 73.78 }] }) };
    return { ok: true, json: async () => ({ current: { time: '2026-12-01T12:00', temperature_2m: 28, relative_humidity_2m: 42, precipitation: 0, weather_code: 1, wind_speed_10m: 12 }, daily: { time: ['2026-12-01'], temperature_2m_min: [19], temperature_2m_max: [30], precipitation_probability_max: [10], precipitation_sum: [0], wind_speed_10m_max: [20], weather_code: [1] } }) };
  };
  const data = await getWeatherForecast('Nashik');
  assert.equal(data.location.name, 'Nashik, Maharashtra, India');
  assert.equal(data.current.temperature_c, 28);
  assert.equal(data.forecast[0].max_c, 30);
  assert.equal(data.source.name, 'Open-Meteo');
  assert.equal(calls.length, 2);
});

test('mandi response normalizes prices and compares an offer in the source unit', async (t) => {
  clearIntelligenceCache();
  const originalFetch = global.fetch;
  const originalKey = env.mandiApiKey;
  t.after(() => { global.fetch = originalFetch; env.mandiApiKey = originalKey; clearIntelligenceCache(); });
  env.mandiApiKey = 'test-key';
  global.fetch = async () => ({ ok: true, json: async () => ({ total: 1, records: [{
    state: 'Maharashtra', district: 'Nashik', market: 'Lasalgaon', commodity: 'Onion', variety: 'Red', grade: 'FAQ',
    arrival_date: '01/12/2026', min_price: '1800', max_price: '2400', modal_price: '2100',
  }] }) });
  const data = await getMandiPrices({ crop: 'Onion', state: 'Maharashtra' });
  assert.equal(data.records.length, 1);
  assert.equal(data.records[0].date, '2026-12-01');
  assert.equal(data.records[0].modal_price, 2100);
  assert.equal(compareMandiPrice(data.records, 2200).difference_per_quintal, 100);
});

test('mandi service follows the official API 10-record page size', async (t) => {
  clearIntelligenceCache();
  const originalFetch = global.fetch;
  const originalKey = env.mandiApiKey;
  t.after(() => { global.fetch = originalFetch; env.mandiApiKey = originalKey; clearIntelligenceCache(); });
  env.mandiApiKey = 'test-key';
  const offsets = [];
  const makeRow = (index) => ({ state: 'Punjab', district: 'Jalandhar', market: `Market ${index}`, commodity: 'Tomato',
    arrival_date: '26/12/2026', min_price: '1000', max_price: '2000', modal_price: String(1500 + index) });
  global.fetch = async (url) => {
    const parsed = new URL(url);
    offsets.push(parsed.searchParams.get('offset'));
    assert.equal(parsed.searchParams.get('limit'), '10');
    const offset = Number(parsed.searchParams.get('offset'));
    return { ok: true, json: async () => ({ total: 11, records: offset === 0
      ? Array.from({ length: 10 }, (_, index) => makeRow(index)) : [makeRow(10)] }) };
  };
  const data = await getMandiPrices({ crop: 'Tomato', state: 'Punjab' });
  assert.deepEqual(offsets, ['0', '10']);
  assert.equal(data.records.length, 11);
  assert.equal(data.records_truncated, false);
});

test('mandi service fails clearly if the official API key is not configured', async (t) => {
  clearIntelligenceCache();
  const originalKey = env.mandiApiKey;
  t.after(() => { env.mandiApiKey = originalKey; clearIntelligenceCache(); });
  env.mandiApiKey = '';
  await assert.rejects(getMandiPrices({ crop: 'Wheat' }), { status: 503 });
});
