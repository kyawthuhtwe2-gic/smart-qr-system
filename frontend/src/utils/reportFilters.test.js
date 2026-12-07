import assert from 'node:assert/strict';
import test from 'node:test';
import { buildReportParams } from './reportFilters.js';

test('includes custom date ranges and report-specific filters', () => {
  assert.deepEqual(buildReportParams({
    period: 'custom',
    startDate: '2026-12-01',
    endDate: '2026-12-07',
    search: '  tea  ',
    page: 2,
    status: 'completed',
    paymentStatus: 'paid',
  }), {
    period: 'custom',
    start_date: '2026-12-01',
    end_date: '2026-12-07',
    search: 'tea',
    status: 'completed',
    payment_status: 'paid',
    page: 2,
    per_page: 15,
  });
});

test('omits empty optional filters and custom dates for preset ranges', () => {
  assert.deepEqual(buildReportParams({
    period: 'today',
    startDate: '2026-12-01',
    endDate: '2026-12-07',
    search: ' ',
    page: 1,
    status: '',
    paymentStatus: '',
  }), {
    period: 'today',
    per_page: 15,
  });
});
