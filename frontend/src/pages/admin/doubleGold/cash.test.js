import assert from 'node:assert/strict';
import test from 'node:test';
import { changeDue, isCashSufficient, previewTotals } from './cash.js';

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

test('previews totals like the server: discount first, then tax, half-up cents', () => {
  const none = { taxRate: '5', discountType: 'none', discountValue: '0' };
  assert.deepEqual(previewTotals('10.00', none), { subtotal: '10.00', discount: '0.00', tax: '0.50', grandTotal: '10.50' });
  assert.deepEqual(previewTotals('10.00', { taxRate: '10', discountType: 'percent', discountValue: '10' }), { subtotal: '10.00', discount: '1.00', tax: '0.90', grandTotal: '9.90' });
  assert.deepEqual(previewTotals('10.00', { taxRate: '0', discountType: 'fixed', discountValue: '2.50' }), { subtotal: '10.00', discount: '2.50', tax: '0.00', grandTotal: '7.50' });
  assert.equal(previewTotals('0.05', { taxRate: '10', discountType: 'none', discountValue: '0' }).tax, '0.01');
});

test('preview is null for invalid tax or discount input', () => {
  assert.equal(previewTotals('10.00', { taxRate: '', discountType: 'none', discountValue: '0' }), null);
  assert.equal(previewTotals('10.00', { taxRate: '101', discountType: 'none', discountValue: '0' }), null);
  assert.equal(previewTotals('10.00', { taxRate: '0', discountType: 'fixed', discountValue: '11' }), null);
  assert.equal(previewTotals('10.00', { taxRate: '0', discountType: 'percent', discountValue: '101' }), null);
});

test('change is due only when cash covers the total', () => {
  assert.equal(changeDue('20', '9.90'), '10.10');
  assert.equal(changeDue('9.90', '9.90'), '0.00');
  assert.equal(changeDue('5', '9.90'), null);
  assert.equal(changeDue('', '9.90'), null);
});
