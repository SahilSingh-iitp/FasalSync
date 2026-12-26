import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { mandiPrices, weatherForecast } from '../controllers/intelligence.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { allowRoles } from '../middleware/roleCheck.middleware.js';

const router = Router();
const intelligenceLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false });
router.use(requireAuth, allowRoles('farmer', 'buyer'), intelligenceLimiter);
router.get('/weather', weatherForecast);
router.get('/mandi-prices', mandiPrices);
export default router;
