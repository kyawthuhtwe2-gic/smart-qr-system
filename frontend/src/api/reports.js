import client from './client';

const REPORT_PATHS = {
  dashboard: 'dashboard',
  sales: 'sales',
  daily: 'daily',
  monthly: 'monthly',
  products: 'products',
  categories: 'categories',
  cash: 'cash',
  refunds: 'refunds',
  stock: 'stock',
  purchases: 'purchases',
  expenses: 'expenses',
  profit: 'profit',
};

export function getReport(report, params, signal) {
  return client.get(`/reports/${REPORT_PATHS[report]}`, { params, signal }).then((response) => response.data);
}

export function downloadReport(params) {
  return client.get('/reports/export', { params, responseType: 'blob' });
}
