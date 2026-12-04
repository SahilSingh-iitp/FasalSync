import test from 'node:test';
import assert from 'node:assert/strict';
import { reserveOfferStock } from '../src/services/offerStock.js';

function makeClient({ product, reservations = [], updatedProduct } = {}) {
  const calls = [];
  return {
    calls,
    async query(sql, values) {
      calls.push({ sql, values });
      if (sql.includes('SELECT * FROM products')) return { rows: product ? [product] : [] };
      if (sql.includes('SELECT fo.product_id')) return { rows: reservations };
      if (sql.includes('UPDATE products')) return { rows: updatedProduct ? [updatedProduct] : [] };
      throw new Error(`Unexpected query: ${sql}`);
    },
  };
}

const demand = {
  crop: 'tomatoes', unit: 'kg', grade: 'standard', max_price_per_unit: '90.00',
};
const offer = {
  product_id: 'product-1', farmer_id: 'farmer-1', offered_quantity: '200.00',
  price_per_unit: '80.00',
};
const product = {
  id: 'product-1', farmer_id: 'farmer-1', crop: 'tomato', unit: 'quintal',
  grade: 'standard', quantity: '10.000000', status: 'active',
};

test('locks listing and reserves demand quantity converted to the listing unit', async () => {
  const client = makeClient({ product, updatedProduct: { ...product, quantity: '8.000000' } });

  const result = await reserveOfferStock(client, demand, offer);

  assert.equal(result.quantityReserved, 2);
  assert.equal(result.product.quantity, '8.000000');
  assert.match(client.calls[0].sql, /FOR UPDATE/);
  assert.deepEqual(client.calls[2].values, [2, 'product-1', 'farmer-1']);
});

test('subtracts historical accepted reservations before allocating new stock', async () => {
  const client = makeClient({
    product: { ...product, quantity: '3.000000' },
    reservations: [{ product_id: 'product-1', offered_quantity: '100.00', unit: 'kg' }],
    updatedProduct: { ...product, quantity: '2.000000' },
  });

  const result = await reserveOfferStock(client, demand, { ...offer, offered_quantity: 100 });

  assert.equal(result.quantityReserved, 1);
  assert.deepEqual(client.calls[2].values, [1, 'product-1', 'farmer-1']);
});

test('rejects insufficient stock and does not update the listing', async () => {
  const client = makeClient({ product: { ...product, quantity: '1.000000' } });

  await assert.rejects(
    reserveOfferStock(client, demand, offer),
    { status: 409, message: /Only 1 quintal/ },
  );
  assert.equal(client.calls.some(({ sql }) => sql.includes('UPDATE products')), false);
});

test('rejects offers that exceed the buyer price ceiling', async () => {
  const client = makeClient({ product });

  await assert.rejects(
    reserveOfferStock(client, demand, { ...offer, price_per_unit: 91 }),
    { status: 409, message: /above the buyer/ },
  );
  assert.equal(client.calls.length, 1);
});
