import client from './client';

export const listSales = (params) => client.get('/sales', { params }).then((response) => response.data);
export const getSalesConfig = () => client.get('/sales/config').then((response) => response.data.data);
export const getSale = (saleId) => client.get(`/sales/${saleId}`).then((response) => response.data.data);
export const createSale = (payload) => client.post('/sales', payload).then((response) => response.data.data);
export const listInvoices = (params) => client.get('/invoices', { params }).then((response) => response.data);
export const getInvoice = (invoiceId) => client.get(`/invoices/${invoiceId}`).then((response) => response.data.data);
export const issueInvoice = (saleId) => client.post(`/sales/${saleId}/invoice`).then((response) => response.data.data);
export const recordCashPayment = (saleId, payload) =>
  client.post(`/sales/${saleId}/payments`, { ...payload, payment_method: 'cash' }).then((response) => response.data.data);
export const recordPayment = (saleId, payload) =>
  client.post(`/sales/${saleId}/payments`, payload).then((response) => response.data.data);
export const createRefund = (saleId, payload) =>
  client.post(`/sales/${saleId}/refunds`, payload).then((response) => response.data.data);
