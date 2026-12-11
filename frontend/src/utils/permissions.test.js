import assert from 'node:assert/strict';
import test from 'node:test';
import { hasAnyPermission, normalizePermissions } from './permissions.js';

test('legacy edit permission expands to available CRUD actions', () => {
  const permissions = normalizePermissions(['items_edit']);

  assert.ok(permissions.includes('items'));
  assert.ok(permissions.includes('items_insert'));
  assert.ok(permissions.includes('items_update'));
  assert.ok(permissions.includes('items_delete'));
  assert.ok(!permissions.includes('items_edit'));
});

test('a granular write permission opens its feature without granting sibling actions', () => {
  const user = { role: 'employee', permissions: ['warehouse_update'] };

  assert.equal(hasAnyPermission(user, ['warehouse']), true);
  assert.equal(hasAnyPermission(user, ['warehouse_update']), true);
  assert.equal(hasAnyPermission(user, ['warehouse_insert']), false);
  assert.equal(hasAnyPermission(user, ['warehouse_delete']), false);
});

test('all sales grants sales visibility without granting write access', () => {
  const user = { role: 'employee', permissions: ['sales_all'] };

  assert.equal(hasAnyPermission(user, ['sales']), true);
  assert.equal(hasAnyPermission(user, ['sales_insert']), false);
  assert.equal(hasAnyPermission(user, ['sales_update']), false);
});

test('buying a package grants package visibility but not other package actions', () => {
  const user = { role: 'employee', permissions: ['package_buy'] };

  assert.equal(hasAnyPermission(user, ['package']), true);
  assert.equal(hasAnyPermission(user, ['package_buy']), true);
  assert.equal(hasAnyPermission(user, ['package_update']), false);
});

test('refund permission opens sales history and grants only refund access', () => {
  const user = { role: 'employee', permissions: ['refunds_insert'] };

  assert.equal(hasAnyPermission(user, ['refunds']), true);
  assert.equal(hasAnyPermission(user, ['refunds_insert']), true);
  assert.equal(hasAnyPermission(user, ['sales_history']), true);
  assert.equal(hasAnyPermission(user, ['sales_history_insert']), false);
});
