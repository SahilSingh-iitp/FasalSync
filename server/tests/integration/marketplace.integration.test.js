import test, { before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { spawnSync } from 'node:child_process';

const databaseUrl = process.env.DATABASE_URL || '';
if (!/(?:\/|=)fasalsync_test(?:\?|$)/.test(databaseUrl)) {
  throw new Error('Integration tests require a database named fasalsync_test; refusing to modify another database');
}

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET ||= 'integration-tests-only-secret-value-at-least-32-chars';

const { default: app } = await import('../../src/app.js');
const { pool } = await import('../../src/config/db.js');
const { processNotificationOutbox } = await import('../../src/services/notification.service.js');
let server;
let baseUrl;
let ids;

function token(id, role) {
  return jwt.sign({ sub: id, role }, process.env.JWT_SECRET);
}

function auth(role, id = ids[role]) {
  return { Authorization: `Bearer ${token(id, role)}` };
}

async function request(path, { role, id, method = 'GET', body, headers = {} } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(role ? auth(role, id) : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = response.status === 204 ? null : await response.json();
  return { response, data };
}

async function createUser(role, fullName) {
  const { rows } = await pool.query(
    `INSERT INTO users(full_name, email, password_hash, role, location)
     VALUES($1, $2, 'integration-test-hash', $3, 'Delhi') RETURNING id`,
    [fullName, `${role}-${crypto.randomUUID()}@integration.test`, role],
  );
  return rows[0].id;
}

async function createProduct(farmerId, { quantity = 10, crop = 'wheat' } = {}) {
  const { rows } = await pool.query(
    `INSERT INTO products(farmer_id, crop, quantity, unit, grade, location, price_per_unit)
     VALUES($1, $2, $3, 'kg', 'standard', 'Delhi', 25) RETURNING *`,
    [farmerId, crop, quantity],
  );
  return rows[0];
}

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(async () => {
  await pool.query(`TRUNCATE TABLE reviews, transactions, fulfilment_offers,
    purchase_order_items, purchase_orders, demand_orders, products, users CASCADE`);
  ids = {
    buyer: await createUser('buyer', 'Test Buyer'),
    buyer2: await createUser('buyer', 'Second Buyer'),
    farmer: await createUser('farmer', 'Test Farmer'),
    farmer2: await createUser('farmer', 'Second Farmer'),
  };
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await pool.end();
});

test('migrations are recorded and checkout validates precision and replays safely', async () => {
  const migrations = await pool.query('SELECT name FROM schema_migrations ORDER BY name');
  assert.deepEqual(migrations.rows.map(({ name }) => name), [
    '001_initial_schema.sql',
    '002_product_orders.sql',
    '003_order_fulfilment.sql',
    '004_store_reviews.sql',
    '005_offer_stock_reservations.sql',
    '006_checkout_idempotency.sql',
    '007_delivery_notifications_password_reset.sql',
    '008_notification_outbox_content.sql',
  ]);
  const migrationRerun = spawnSync(process.execPath, ['src/migrate.js'], {
    cwd: process.cwd(),
    encoding: 'utf8',
    env: process.env,
  });
  assert.equal(migrationRerun.status, 0, migrationRerun.stderr || migrationRerun.stdout);

  const product = await createProduct(ids.farmer);
  const key = crypto.randomUUID();
  const cart = {
    deliveryLocation: 'Delhi',
    items: [{ productId: product.id, quantity: 1.234, pricePerUnit: 25 }],
  };
  const invalid = await request('/api/orders', {
    role: 'buyer', method: 'POST', body: cart, headers: { 'Idempotency-Key': key },
  });
  assert.equal(invalid.response.status, 400);

  cart.items[0].quantity = 3.25;
  const first = await request('/api/orders', {
    role: 'buyer', method: 'POST', body: cart, headers: { 'Idempotency-Key': key },
  });
  const replay = await request('/api/orders', {
    role: 'buyer', method: 'POST', body: cart, headers: { 'Idempotency-Key': key },
  });
  assert.equal(first.response.status, 201);
  assert.equal(replay.response.status, 200);
  assert.equal(replay.data.id, first.data.id);
  assert.equal(replay.data.idempotentReplay, true);
  assert.equal(Number((await pool.query('SELECT quantity FROM products WHERE id=$1', [product.id])).rows[0].quantity), 6.75);

  const changed = await request('/api/orders', {
    role: 'buyer', method: 'POST', body: { ...cart, deliveryLocation: 'Noida' },
    headers: { 'Idempotency-Key': key },
  });
  assert.equal(changed.response.status, 409);
});

test('checkout races cannot allocate more stock than exists', async () => {
  const product = await createProduct(ids.farmer, { quantity: 10 });
  const makeCheckout = (buyerId) => request('/api/orders', {
    role: 'buyer', id: buyerId, method: 'POST',
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    body: { deliveryLocation: 'Delhi', items: [{ productId: product.id, quantity: 7, pricePerUnit: 25 }] },
  });
  const results = await Promise.all([makeCheckout(ids.buyer), makeCheckout(ids.buyer2)]);
  assert.deepEqual(results.map(({ response }) => response.status).sort(), [201, 409]);
  assert.equal(Number((await pool.query('SELECT quantity FROM products WHERE id=$1', [product.id])).rows[0].quantity), 3);
});

test('buyer cancellation restores inventory; farmer confirms and completes order items', async () => {
  const product = await createProduct(ids.farmer, { quantity: 10 });
  const checkout = async (quantity) => request('/api/orders', {
    role: 'buyer', method: 'POST', headers: { 'Idempotency-Key': crypto.randomUUID() },
    body: { deliveryLocation: 'Delhi', items: [{ productId: product.id, quantity, pricePerUnit: 25 }] },
  });

  const placed = await checkout(4);
  const itemId = placed.data.items[0].id;
  const cancelled = await request(`/api/orders/items/${itemId}/status`, {
    role: 'buyer', method: 'PATCH', body: { status: 'cancelled' },
  });
  assert.equal(cancelled.response.status, 200);
  assert.equal(Number((await pool.query('SELECT quantity FROM products WHERE id=$1', [product.id])).rows[0].quantity), 10);

  const nextOrder = await checkout(2);
  const nextItemId = nextOrder.data.items[0].id;
  assert.equal((await request(`/api/orders/items/${nextItemId}/status`, { role: 'farmer', method: 'PATCH', body: { status: 'confirmed' } })).response.status, 200);
  assert.equal((await request(`/api/orders/items/${nextItemId}/status`, { role: 'farmer', method: 'PATCH', body: { status: 'completed' } })).response.status, 200);
  const buyerCancelAfterConfirm = await request(`/api/orders/items/${nextItemId}/status`, { role: 'buyer', method: 'PATCH', body: { status: 'cancelled' } });
  assert.equal(buyerCancelAfterConfirm.response.status, 409);
});

test('delivery state transitions retain history and create in-app outbox notifications', async () => {
  const product = await createProduct(ids.farmer, { quantity: 10 });
  const placed = await request('/api/orders', {
    role: 'buyer', method: 'POST', headers: { 'Idempotency-Key': crypto.randomUUID() },
    body: { deliveryLocation: 'Delhi', items: [{ productId: product.id, quantity: 2, pricePerUnit: 25 }] },
  });
  const itemId = placed.data.items[0].id;

  assert.equal((await request(`/api/orders/items/${itemId}/delivery`, { role: 'farmer', method: 'PATCH', body: { status: 'in_transit' } })).response.status, 409);
  assert.equal((await request(`/api/orders/items/${itemId}/status`, { role: 'farmer', method: 'PATCH', body: { status: 'confirmed' } })).response.status, 200);

  for (const status of ['preparing', 'ready_for_pickup', 'in_transit', 'delivered']) {
    const response = await request(`/api/orders/items/${itemId}/delivery`, {
      role: 'farmer', method: 'PATCH', body: { status, note: `Updated to ${status}` },
    });
    assert.equal(response.response.status, 200, JSON.stringify(response.data));
  }
  const buyerOrders = await request('/api/orders/mine', { role: 'buyer' });
  const tracked = buyerOrders.data[0].items[0];
  assert.equal(tracked.delivery_status, 'delivered');
  assert.deepEqual(tracked.delivery_history.map(({ status }) => status), [
    'pending', 'preparing', 'ready_for_pickup', 'in_transit', 'delivered',
  ]);

  const processed = await processNotificationOutbox();
  assert.equal(processed, 6); // new order to farmer, order confirmation, and four delivery updates
  const notifications = await request('/api/notifications', { role: 'buyer' });
  assert.equal(notifications.data.unreadCount, 5);
  assert.equal(notifications.data.items.length, 5);
  const marked = await request(`/api/notifications/${notifications.data.items[0].id}/read`, { role: 'buyer', method: 'PATCH' });
  assert.equal(marked.response.status, 200);
});

test('password reset links expire, are single-use, and update the login password', async () => {
  const userResult = await pool.query('SELECT email FROM users WHERE id=$1', [ids.buyer]);
  const requested = await request('/api/auth/forgot-password', {
    method: 'POST', body: { email: userResult.rows[0].email.toUpperCase() },
  });
  assert.equal(requested.response.status, 202);
  assert.ok(requested.data.developmentResetUrl);
  const token = new URL(requested.data.developmentResetUrl).searchParams.get('token');

  const updated = await request('/api/auth/reset-password', {
    method: 'POST', body: { token, password: 'HarvestNewPass2026' },
  });
  assert.equal(updated.response.status, 200);
  const reused = await request('/api/auth/reset-password', {
    method: 'POST', body: { token, password: 'HarvestOtherPass2026' },
  });
  assert.equal(reused.response.status, 400);
  const login = await request('/api/auth/login', {
    method: 'POST', body: { email: userResult.rows[0].email, password: 'HarvestNewPass2026' },
  });
  assert.equal(login.response.status, 200);

  const expiredRequest = await request('/api/auth/forgot-password', {
    method: 'POST', body: { email: userResult.rows[0].email },
  });
  const expiredToken = new URL(expiredRequest.data.developmentResetUrl).searchParams.get('token');
  const { createHash } = await import('node:crypto');
  const hash = createHash('sha256').update(expiredToken).digest('hex');
  await pool.query("UPDATE password_reset_tokens SET expires_at = NOW() - INTERVAL '1 minute' WHERE token_hash=$1", [hash]);
  const expired = await request('/api/auth/reset-password', {
    method: 'POST', body: { token: expiredToken, password: 'AnotherNewPassword2026' },
  });
  assert.equal(expired.response.status, 400);
});

test('simultaneous offer acceptance cannot over-fulfil demand or reserve stock twice', async () => {
  const product = await createProduct(ids.farmer, { quantity: 10 });
  const demandResponse = await request('/api/demands', {
    role: 'buyer', method: 'POST',
    body: { crop: 'wheat', requestedQuantity: 10, unit: 'kg', grade: 'standard', deliveryLocation: 'Delhi', allowPartial: true },
  });
  assert.equal(demandResponse.response.status, 201);
  const demandId = demandResponse.data.id;

  const offers = await Promise.all([ids.farmer, ids.farmer2].map(async (farmerId) => {
    const listing = farmerId === ids.farmer ? product : await createProduct(farmerId, { quantity: 10 });
    const result = await request(`/api/demands/${demandId}/offers`, {
      role: 'farmer', id: farmerId, method: 'POST',
      body: { offeredQuantity: 6, pricePerUnit: 20, productId: listing.id },
    });
    assert.equal(result.response.status, 201, JSON.stringify(result.data));
    return result.data.id;
  }));

  const accept = (offerId) => request(`/api/demands/offers/${offerId}/accept`, { role: 'buyer', method: 'POST' });
  const results = await Promise.all(offers.map(accept));
  assert.deepEqual(results.map(({ response }) => response.status).sort(), [200, 409]);
  const demand = (await pool.query('SELECT accepted_quantity FROM demand_orders WHERE id=$1', [demandId])).rows[0];
  assert.equal(Number(demand.accepted_quantity), 6);
  const transactionCount = await pool.query('SELECT count(*)::int AS count FROM transactions WHERE demand_order_id=$1', [demandId]);
  assert.equal(transactionCount.rows[0].count, 1);
  const reserved = await pool.query("SELECT count(*)::int AS count FROM fulfilment_offers WHERE demand_order_id=$1 AND status='accepted'", [demandId]);
  assert.equal(reserved.rows[0].count, 1);
});
