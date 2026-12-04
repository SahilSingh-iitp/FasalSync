import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { requestMatching } from '../src/controllers/recommendation.controller.js';

let server;

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test('Node recommendation client sends the structured request to the AI service route', async () => {
  let received;
  server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    received = { method: req.method, url: req.url, body: JSON.parse(body) };
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify([{ demand_id: 'd1', recommendations: [] }]));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  const payload = { demands: [{ id: 'd1', crop: 'rice' }], products: [{ id: 'p1', crop: 'rice' }] };
  const response = await requestMatching(
    '/matching/buyer/farmers',
    payload,
    `http://127.0.0.1:${server.address().port}`,
  );

  assert.deepEqual(received, {
    method: 'POST',
    url: '/matching/buyer/farmers',
    body: payload,
  });
  assert.deepEqual(response, [{ demand_id: 'd1', recommendations: [] }]);
});
