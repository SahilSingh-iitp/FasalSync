import test from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { errorHandler } from '../src/middleware/errorHandler.js';

function capture(error, { headersSent = false } = {}) {
  let statusCode;
  let body;
  let passedError;
  const response = {
    headersSent,
    status(code) { statusCode = code; return this; },
    json(value) { body = value; return this; },
  };
  errorHandler(error, { originalUrl: '/api/test' }, response, (nextError) => { passedError = nextError; });
  return { statusCode, body, passedError };
}

test('maps schema errors to 400 with field details', () => {
  const error = z.object({ quantity: z.number().positive() }).safeParse({ quantity: -1 }).error;
  const result = capture(error);
  assert.equal(result.statusCode, 400);
  assert.equal(result.body.error, 'Request validation failed');
  assert.equal(result.body.details[0].field, 'quantity');
});

test('maps malformed JSON and database constraint conflicts to client responses', () => {
  assert.deepEqual(capture({ type: 'entity.parse.failed' }), {
    statusCode: 400,
    body: { error: 'Malformed JSON request body' },
    passedError: undefined,
  });
  assert.equal(capture({ code: '23505', message: 'duplicate secret' }).statusCode, 409);
  assert.equal(capture({ code: '22P02', message: 'invalid input' }).statusCode, 400);
});

test('hides server errors and forwards errors after headers were sent', () => {
  const hidden = capture({ code: '08006', message: 'sensitive connection detail' });
  assert.equal(hidden.statusCode, 500);
  assert.deepEqual(hidden.body, { error: 'Internal server error' });
  const sent = new Error('already sent');
  assert.equal(capture(sent, { headersSent: true }).passedError, sent);
});

test('returns explicitly safe external-provider errors without exposing internal failures', () => {
  const result = capture({ status: 503, expose: true, message: 'Mandi prices need an API key.' });
  assert.equal(result.statusCode, 503);
  assert.deepEqual(result.body, { error: 'Mandi prices need an API key.' });
});
