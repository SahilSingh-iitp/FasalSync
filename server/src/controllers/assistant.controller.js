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

function assistantUpstreamError(status, message) {
  const error = new Error(message);
  error.status = status;
  error.assistantUpstreamError = true;
  return error;
}

function handleAssistantError(error, res, next) {
  if (error?.assistantUpstreamError) {
    return res.status(error.status).json({ error: error.message });
  }
  return next(error);
}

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
    const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
    throw assistantUpstreamError(
      503,
      timedOut
        ? 'The assistant is taking longer than expected. Please try again shortly.'
        : 'The assistant service is unavailable. Please try again shortly or continue with the form.',
    );
  }
  if (!response.ok) {
    const status = response.status === 429 || response.status >= 500 ? 503 : 502;
    throw assistantUpstreamError(
      status,
      status === 503
        ? 'The assistant service is temporarily unavailable. Please try again or continue with the form.'
        : 'The assistant service could not process this message. Please try again.',
    );
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw assistantUpstreamError(502, 'The assistant service returned an invalid response. Please try again.');
  }
  if (!data || typeof data.reply !== 'string' || !data.reply.trim()) {
    throw assistantUpstreamError(502, 'The assistant service returned an invalid response. Please try again.');
  }
  return data;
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
    handleAssistantError(error, res, next);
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
    handleAssistantError(error, res, next);
  }
}
