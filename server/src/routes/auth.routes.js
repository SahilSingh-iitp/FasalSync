import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { register, login } from '../controllers/auth.controller.js';
import { requestPasswordReset, resetPassword } from '../controllers/passwordReset.controller.js';

const router = Router();
const resetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many password reset attempts. Please wait and try again.' },
});

router.post('/register', register);
router.post('/login', login);
router.post('/forgot-password', resetLimiter, requestPasswordReset);
router.post('/reset-password', resetLimiter, resetPassword);

export default router;
