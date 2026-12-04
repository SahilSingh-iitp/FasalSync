import { z } from 'zod';
import { env } from '../config/env.js';

const messageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(2000),
});

const chatSchema = z.object({
  context: z.enum(['onboarding', 'listing', 'demand', 'marketplace']).default('marketplace'),
  language: z.enum(['en', 'hi']).default('en'),
  message: z.string().trim().min(1).max(1200),
  history: z.array(messageSchema).max(12).default([]),
  state: z.record(z.string(), z.unknown()).default({}),
}).strict();

const preAuthChatSchema = z.object({
  role: z.enum(['farmer', 'buyer']),
  language: z.enum(['en', 'hi']).default('en'),
  message: z.string().trim().min(1).max(1200),
  history: z.array(messageSchema).max(12).default([]),
}).strict();

export async function requestAssistant(payload, serviceUrl = env.aiServiceUrl) {
  let response;
  try {
    response = await fetch(`${serviceUrl}/assistant/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify(payload),
    });
  } catch (error) {
    const unavailable = new Error('The assistant is temporarily unavailable. Please try again or use the form.');
    unavailable.status = 503;
    throw unavailable;
  }
  if (!response.ok) {
    const unavailable = new Error('The assistant could not process this message. Please try again.');
    unavailable.status = response.status === 429 ? 503 : 502;
    throw unavailable;
  }
  return response.json();
}

export async function chat(req, res, next) {
  try {
    const parsed = chatSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please send a valid assistant message.' });
    }
    const response = await requestAssistant({ ...parsed.data, role: req.user.role });
    res.json(response);
  } catch (error) {
    next(error);
  }
}

export async function preAuthChat(req, res, next) {
  try {
    const parsed = preAuthChatSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please send a valid onboarding question.' });
    }
    const response = await requestAssistant({
      ...parsed.data,
      context: 'preauth',
      state: {},
    });
    res.json({ reply: response.reply, provider_status: response.provider_status });
  } catch (error) {
    next(error);
  }
}
