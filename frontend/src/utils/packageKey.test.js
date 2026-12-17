import assert from 'node:assert/strict';
import test from 'node:test';
import { resolvePackageKey } from './packageKey.js';

test('uses the package returned by the server', () => {
  assert.equal(resolvePackageKey('silver'), 'silver');
  assert.equal(resolvePackageKey('gold'), 'gold');
});

test('defaults to Silver only when the server omits the package', () => {
  assert.equal(resolvePackageKey(null), 'silver');
  assert.equal(resolvePackageKey(undefined), 'silver');
  assert.equal(resolvePackageKey(''), 'silver');
});

test('fails closed for an unknown package returned by the server', () => {
  assert.equal(resolvePackageKey('unknown'), null);
});
