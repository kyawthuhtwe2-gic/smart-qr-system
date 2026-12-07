import assert from 'node:assert/strict';
import test from 'node:test';
import { resolvePackageKey } from './packageKey.js';

test('uses the server-assigned package over the frontend fallback', () => {
  assert.equal(resolvePackageKey('gold', 'double_gold'), 'gold');
  assert.equal(resolvePackageKey('double_gold', 'gold'), 'double_gold');
});

test('uses the configured package only when the server omits it', () => {
  assert.equal(resolvePackageKey(null, 'double_gold'), 'double_gold');
  assert.equal(resolvePackageKey(undefined, 'gold'), 'gold');
  assert.equal(resolvePackageKey(undefined, 'invalid'), 'gold');
});

test('fails closed for an unknown package returned by the server', () => {
  assert.equal(resolvePackageKey('unknown', 'double_gold'), null);
});
