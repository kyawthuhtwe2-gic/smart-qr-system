import test from 'node:test';
import assert from 'node:assert/strict';
import { appendRolePath, rolePrefixFor, rolePrefixFromPath } from './rolePaths.js';

test('role prefixes map employee and admin to their route roots', () => {
  assert.equal(rolePrefixFor('employee'), '/employee');
  assert.equal(rolePrefixFor('admin'), '/admin');
  assert.equal(rolePrefixFor('unknown'), '/admin');
});

test('role prefix detection handles nested paths without matching similar names', () => {
  assert.equal(rolePrefixFromPath('/employee'), '/employee');
  assert.equal(rolePrefixFromPath('/employee/sales_history/12'), '/employee');
  assert.equal(rolePrefixFromPath('/employees/sales'), '/admin');
});

test('role paths preserve suffixes and query strings', () => {
  assert.equal(appendRolePath('/employee', '/items?new=1'), '/employee/items?new=1');
  assert.equal(appendRolePath('/employee', 'sales'), '/employee/sales');
  assert.equal(appendRolePath('/admin'), '/admin');
});
