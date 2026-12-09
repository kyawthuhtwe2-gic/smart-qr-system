import assert from 'node:assert/strict';
import test from 'node:test';
import { resolvePackageKey } from './packageKey.js';

test('uses the package returned by the server', () => {
  assert.equal(resolvePackageKey('gold'), 'gold');
  assert.equal(resolvePackageKey('double_gold'), 'double_gold');
});

test('defaults to Gold only when the server omits the package', () => {
  assert.equal(resolvePackageKey(null), 'gold');
  assert.equal(resolvePackageKey(undefined), 'gold');
  assert.equal(resolvePackageKey(''), 'gold');
});

test('fails closed for an unknown package returned by the server', () => {
  assert.equal(resolvePackageKey('unknown'), null);
});
