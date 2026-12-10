import test from 'node:test';
import assert from 'node:assert/strict';
import { appendRolePath, rolePrefixFor, rolePrefixFromPath } from './rolePaths.js';

test('role prefixes map staff, assistance, and admin to their route roots', () => {
  assert.equal(rolePrefixFor('staff'), '/staff');
  assert.equal(rolePrefixFor('assistance'), '/assistance');
  assert.equal(rolePrefixFor('admin'), '/admin');
  assert.equal(rolePrefixFor('unknown'), '/admin');
});

test('role prefix detection handles nested paths without matching similar names', () => {
  assert.equal(rolePrefixFromPath('/staff'), '/staff');
  assert.equal(rolePrefixFromPath('/staff/sales_history/12'), '/staff');
  assert.equal(rolePrefixFromPath('/assistance/warehouse'), '/assistance');
  assert.equal(rolePrefixFromPath('/staffing/sales'), '/admin');
});

test('role paths preserve suffixes and query strings', () => {
  assert.equal(appendRolePath('/assistance', '/items?new=1'), '/assistance/items?new=1');
  assert.equal(appendRolePath('/staff', 'sales'), '/staff/sales');
  assert.equal(appendRolePath('/admin'), '/admin');
});
