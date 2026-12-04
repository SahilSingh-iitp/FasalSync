import test from 'node:test';
import assert from 'node:assert/strict';
import { convertQuantity, cropsCompatible } from '../src/utils/stockUnits.js';

test('converts between supported marketplace units', () => {
  assert.equal(convertQuantity(1250, 'kg', 'tonne'), 1.25);
  assert.equal(convertQuantity(1.5, 'tonnes', 'quintal'), 15);
  assert.equal(convertQuantity(2, 'quintal', 'kilograms'), 200);
  assert.equal(convertQuantity(3, 'bags', 'bags'), 3);
});

test('rejects invalid quantities and unsupported cross-unit conversions', () => {
  assert.equal(convertQuantity(-1, 'kg', 'kg'), null);
  assert.equal(convertQuantity(1, 'bag', 'kg'), null);
  assert.equal(convertQuantity(Number.NaN, 'kg', 'kg'), null);
});

test('matches crop plurals and known descriptive variants without matching unrelated crops', () => {
  assert.equal(cropsCompatible('Tomatoes', 'tomato'), true);
  assert.equal(cropsCompatible('tomato', 'organic red tomato'), true);
  assert.equal(cropsCompatible('tomato', 'potato'), false);
});
