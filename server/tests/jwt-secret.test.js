import test from 'node:test';
import assert from 'node:assert/strict';
import { validateProductionJwtSecret } from '../src/config/jwtSecret.js';

test('production JWT secret rejects a missing value', () => {
  assert.throws(() => validateProductionJwtSecret(undefined), /at least 32 characters/);
});

test('production JWT secret rejects short and known development secrets', () => {
  assert.throws(() => validateProductionJwtSecret('short-secret'), /at least 32 characters/);
  assert.throws(() => validateProductionJwtSecret('local-only-change-me'), /at least 32 characters/);
  assert.throws(() => validateProductionJwtSecret('replace-with-a-long-random-secret'), /at least 32 characters/);
});

test('production JWT secret rejects surrounding whitespace', () => {
  assert.throws(
    () => validateProductionJwtSecret('  This-is-a-valid-test-secret-32chars!  '),
    /at least 32 characters/,
  );
});

test('production JWT secret accepts a unique value of at least 32 characters', () => {
  const secret = 'This-is-a-valid-test-secret-32chars!';
  assert.equal(validateProductionJwtSecret(secret), secret);
});
