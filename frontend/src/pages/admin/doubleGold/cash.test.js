import assert from 'node:assert/strict';
import test from 'node:test';
import { isCashSufficient } from './cash.js';

test('accepts cash equal to or above the server total without floating-point rounding', () => {
  assert.equal(isCashSufficient('0.30', '0.30'), true);
  assert.equal(isCashSufficient('0.31', '0.30'), true);
});

test('rejects insufficient, malformed, and out-of-range cash values', () => {
  assert.equal(isCashSufficient('0.29', '0.30'), false);
  assert.equal(isCashSufficient('1.001', '1.00'), false);
  assert.equal(isCashSufficient('10000000000.00', '1.00'), false);
  assert.equal(isCashSufficient('', '1.00'), false);
});
