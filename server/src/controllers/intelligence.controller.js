import { z } from 'zod';
import { compareMandiPrice, getMandiPrices } from '../services/mandi.service.js';
import { getWeatherForecast } from '../services/weather.service.js';

const weatherSchema = z.object({ location: z.string().trim().min(2).max(160) }).strict();
const mandiSchema = z.object({
  crop: z.string().trim().min(2).max(100),
  state: z.string().trim().max(100).optional(),
  district: z.string().trim().max(100).optional(),
  market: z.string().trim().max(100).optional(),
  fromDate: z.string().date().optional(),
  toDate: z.string().date().optional(),
  offerPrice: z.coerce.number().nonnegative().max(1_000_000_000).optional(),
}).strict();

export async function weatherForecast(req, res, next) {
  try {
    const parsed = weatherSchema.safeParse(req.query);
    if (!parsed.success) return res.status(400).json({ error: 'Enter a location name to view the forecast.' });
    res.json(await getWeatherForecast(parsed.data.location));
  } catch (error) { next(error); }
}

export async function mandiPrices(req, res, next) {
  try {
    const parsed = mandiSchema.safeParse(req.query);
    if (!parsed.success) return res.status(400).json({ error: 'Choose a crop and valid market filters.' });
    if (parsed.data.fromDate && parsed.data.toDate && parsed.data.fromDate > parsed.data.toDate) {
      return res.status(400).json({ error: 'Start date must be on or before end date.' });
    }
    const data = await getMandiPrices(parsed.data);
    if (parsed.data.offerPrice !== undefined) data.comparison = compareMandiPrice(data.records, parsed.data.offerPrice);
    res.json(data);
  } catch (error) { next(error); }
}
