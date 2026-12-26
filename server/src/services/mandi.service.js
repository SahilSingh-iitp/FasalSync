import { env } from '../config/env.js';
import { cached } from './intelligenceCache.js';

const TTL_MS = 20 * 60 * 1000;
const PAGE_SIZE = 10;
const MAX_RECORDS = 100;

function httpError(status, message) { const error = new Error(message); error.status = status; error.expose = true; return error; }
function norm(value) { return String(value || '').trim().toLocaleLowerCase(); }
function asNumber(value) { const number = Number(String(value ?? '').replaceAll(',', '')); return Number.isFinite(number) ? number : null; }
function parseDate(value) {
  if (!value) return null;
  const parts = String(value).split(/[/-]/);
  if (parts.length !== 3) return null;
  if (parts[0].length === 4) return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
  return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
}

async function fetchPage(query, offset) {
  const url = new URL(`${env.mandiApiBaseUrl}/${env.mandiResourceId}`);
  url.searchParams.set('api-key', env.mandiApiKey);
  url.searchParams.set('format', 'json');
  // data.gov.in currently clamps this resource to 10 records per response.
  url.searchParams.set('limit', String(PAGE_SIZE));
  url.searchParams.set('offset', String(offset));
  if (query.crop) url.searchParams.set('filters[commodity]', query.crop);
  if (query.state) url.searchParams.set('filters[state]', query.state);
  let response;
  try { response = await fetch(url, { signal: AbortSignal.timeout(9000) }); }
  catch { throw httpError(503, 'Official mandi prices are temporarily unavailable. Please retry later.'); }
  if (!response.ok) {
    if (response.status === 404) throw httpError(503, 'The official mandi API resource is not currently available.');
    if (response.status === 401 || response.status === 403) throw httpError(503, 'Mandi price access is not authorized. Check the data.gov.in API key and resource access.');
    if (response.status === 429) throw httpError(503, 'The official mandi source is rate limiting requests. Wait a few minutes and retry.');
    throw httpError(502, `The official mandi source returned HTTP ${response.status}. Please retry later.`);
  }
  let data;
  try { data = await response.json(); } catch { throw httpError(502, 'The official mandi price source returned invalid data.'); }
  if (!Array.isArray(data.records)) throw httpError(502, data.message || 'The official mandi source returned no records field.');
  return { records: data.records, total: Number(data.total || data.count || 0) };
}

export async function getMandiPrices(filters) {
  if (!env.mandiApiKey) throw httpError(503, 'Mandi prices need a data.gov.in API key. Set MANDI_API_KEY in the server environment.');
  const cacheKey = `mandi:${JSON.stringify(filters)}`;
  return cached(cacheKey, TTL_MS, async () => {
    const first = await fetchPage(filters, 0);
    let rows = [...first.records];
    // Fetch at most 100 records to keep requests bounded while covering the 10-row API page cap.
    for (let offset = PAGE_SIZE; offset < Math.min(first.total, MAX_RECORDS); offset += PAGE_SIZE) {
      if (rows.length >= MAX_RECORDS) break;
      const page = await fetchPage(filters, offset);
      rows.push(...page.records);
      if (page.records.length < PAGE_SIZE) break;
    }
    const from = filters.fromDate || '';
    const to = filters.toDate || '';
    const filtered = rows.filter((row) => {
      const date = parseDate(row.arrival_date ?? row.Arrival_Date);
      return norm(row.commodity ?? row.Commodity).includes(norm(filters.crop))
        && (!filters.state || norm(row.state ?? row.State).includes(norm(filters.state)))
        && (!filters.district || norm(row.district ?? row.District).includes(norm(filters.district)))
        && (!filters.market || norm(row.market ?? row.Market).includes(norm(filters.market)))
        && (!from || (date && date >= from)) && (!to || (date && date <= to));
    }).map((row) => ({
      state: row.state ?? row.State ?? '', district: row.district ?? row.District ?? '',
      market: row.market ?? row.Market ?? '', commodity: row.commodity ?? row.Commodity ?? '',
      variety: row.variety ?? row.Variety ?? '', grade: row.grade ?? row.Grade ?? '',
      date: parseDate(row.arrival_date ?? row.Arrival_Date),
      min_price: asNumber(row.min_price ?? row.Min_x0020_Price),
      max_price: asNumber(row.max_price ?? row.Max_x0020_Price),
      modal_price: asNumber(row.modal_price ?? row.Modal_x0020_Price), currency: 'INR', unit: 'quintal',
    })).filter((row) => row.date && row.modal_price !== null);
    filtered.sort((a, b) => b.date.localeCompare(a.date) || a.market.localeCompare(b.market));
    return {
      records: filtered.slice(0, 500),
      records_truncated: first.total > MAX_RECORDS,
      source: { name: 'AGMARKNET / Open Government Data (India)', url: 'https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi', license: 'Government Open Data License - India', updated_at: filtered[0]?.date || null },
      unit_note: 'Wholesale prices are reported in ₹ per quintal by the source. This is a market benchmark, not a guaranteed transaction price.',
    };
  });
}

export function compareMandiPrice(records, offerPrice) {
  const price = Number(offerPrice);
  if (!Number.isFinite(price) || price < 0) return null;
  const valid = records.filter((row) => row.modal_price !== null);
  if (!valid.length) return null;
  const average = valid.reduce((sum, row) => sum + row.modal_price, 0) / valid.length;
  return { offer_price_per_quintal: price, average_modal_price_per_quintal: Math.round(average * 100) / 100,
    difference_per_quintal: Math.round((price - average) * 100) / 100,
    compared_records: valid.length, newest_source_date: valid.reduce((max, row) => row.date > max ? row.date : max, valid[0].date) };
}
