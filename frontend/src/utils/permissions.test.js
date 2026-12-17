import assert from 'node:assert/strict';
import test from 'node:test';
import { PERMISSION_OPTIONS, hasAnyPermission, normalizePermissions } from './permissions.js';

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

test('package is not an assignable employee permission', () => {
  assert.equal(PERMISSION_OPTIONS.some((option) => option.key === 'package'), false);
  assert.equal(hasAnyPermission({ role: 'admin' }, ['package']), true);
});

test('refund permission opens sales history and grants only refund access', () => {
  const user = { role: 'employee', permissions: ['refunds_insert'] };

  assert.equal(hasAnyPermission(user, ['refunds']), true);
  assert.equal(hasAnyPermission(user, ['refunds_insert']), true);
  assert.equal(hasAnyPermission(user, ['sales_history']), true);
  assert.equal(hasAnyPermission(user, ['sales_history_insert']), false);
});
