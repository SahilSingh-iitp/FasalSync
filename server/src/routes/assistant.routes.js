import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { chat, preAuthChat } from '../controllers/assistant.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { allowRoles } from '../middleware/roleCheck.middleware.js';

const router = Router();
const assistantLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Assistant usage is temporarily limited. Please try again later.' },
});

router.post('/chat', requireAuth, allowRoles('farmer', 'buyer'), assistantLimiter, chat);

const preAuthAssistantLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Onboarding help is temporarily limited. Please try again later.' },
});

router.post('/onboarding-chat', preAuthAssistantLimiter, preAuthChat);

export default router;
