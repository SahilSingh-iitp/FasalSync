import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import jwt from 'jsonwebtoken';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'assistant-route-test-secret-with-32-plus-characters';

let aiServer;
let apiServer;
let apiUrl;
let forwarded;

before(async () => {
  aiServer = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    forwarded = { url: req.url, body: JSON.parse(body) };
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      reply: 'I can help with that.', state: {}, missing_fields: [], follow_up_question: null,
      ready_for_review: false, preview: null, provider_status: 'gemini',
    }));
  });
  await new Promise((resolve) => aiServer.listen(0, '127.0.0.1', resolve));
  process.env.AI_SERVICE_URL = `http://127.0.0.1:${aiServer.address().port}`;
  const { default: app } = await import('../src/app.js');
  apiServer = createServer(app);
  await new Promise((resolve) => apiServer.listen(0, '127.0.0.1', resolve));
  apiUrl = `http://127.0.0.1:${apiServer.address().port}`;
});

after(async () => {
  for (const server of [apiServer, aiServer]) {
    if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});

function token(role) {
  return jwt.sign({ sub: '4e54a25d-6d71-452d-9a74-61c0bb7d5a0b', role }, process.env.JWT_SECRET);
}

test('assistant gateway requires an authenticated buyer or farmer', async () => {
  assert.equal((await fetch(`${apiUrl}/api/assistant/chat`, { method: 'POST' })).status, 401);
  const adminResponse = await fetch(`${apiUrl}/api/assistant/chat`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token('admin')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'hello' }),
  });
  assert.equal(adminResponse.status, 403);
});

test('gateway derives role from the signed session and forwards to internal AI service', async () => {
  const response = await fetch(`${apiUrl}/api/assistant/chat`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token('farmer')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ context: 'listing', language: 'en', message: 'Help list wheat', history: [], state: {} }),
  });

  assert.equal(response.status, 200);
  assert.equal(forwarded.url, '/assistant/chat');
  assert.equal(forwarded.body.role, 'farmer');
  assert.equal((await response.json()).reply, 'I can help with that.');
});

test('gateway strips UI-only metadata from conversation history', async () => {
  const response = await fetch(`${apiUrl}/api/assistant/chat`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token('buyer')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      context: 'marketplace',
      message: 'I want to buy produce in New Delhi.',
      history: [{ role: 'assistant', content: 'What is your location?', providerStatus: 'gemini' }],
    }),
  });

  assert.equal(response.status, 200);
  assert.deepEqual(forwarded.body.history, [{ role: 'assistant', content: 'What is your location?' }]);
});

test('pre-auth onboarding chat is public, role-guided, and cannot return an action preview', async () => {
  const response = await fetch(`${apiUrl}/api/assistant/onboarding-chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'buyer', language: 'en', message: 'How do I find produce?' }),
  });

  assert.equal(response.status, 200);
  assert.equal(forwarded.url, '/assistant/chat');
  assert.equal(forwarded.body.role, 'buyer');
  assert.equal(forwarded.body.context, 'preauth');
  assert.deepEqual(forwarded.body.state, {});
  const body = await response.json();
  assert.equal(body.reply, 'I can help with that.');
  assert.equal('preview' in body, false);
});

test('pre-auth onboarding chat rejects additional fields', async () => {
  const response = await fetch(`${apiUrl}/api/assistant/onboarding-chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'farmer', message: 'Help me', state: { location: 'Kanpur' } }),
  });

  assert.equal(response.status, 400);
});

test('client cannot override session role or send malformed data', async () => {
  const previousForwarded = forwarded;
  const response = await fetch(`${apiUrl}/api/assistant/chat`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token('buyer')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'farmer', context: 'demand', message: 'help' }),
  });

  assert.equal(response.status, 400);
  assert.equal(forwarded, previousForwarded);
});
