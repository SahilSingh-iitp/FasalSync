import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import jwt from 'jsonwebtoken';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'recommendation-route-test-secret-with-32-plus-characters';

let server;
let baseUrl;
let app;

before(async () => {
  ({ default: app } = await import('../src/app.js'));
  server = createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

function token(role) {
  return jwt.sign({ sub: '0f286353-22f5-4e8d-a4c8-88b7a365e44f', role }, process.env.JWT_SECRET);
}

test('recommendation endpoints require an authenticated session', async () => {
  for (const path of ['/api/recommendations/demands', '/api/recommendations/farmers', '/api/recommendations/products']) {
    const response = await fetch(`${baseUrl}${path}`);
    assert.equal(response.status, 401, path);
  }
});

test('recommendation endpoints enforce buyer and farmer roles before data access', async () => {
  const cases = [
    ['/api/recommendations/demands', 'buyer'],
    ['/api/recommendations/farmers', 'farmer'],
    ['/api/recommendations/products', 'farmer'],
  ];
  for (const [path, role] of cases) {
    const response = await fetch(`${baseUrl}${path}`, {
      headers: { Authorization: `Bearer ${token(role)}` },
    });
    assert.equal(response.status, 403, `${role} -> ${path}`);
  }
});
