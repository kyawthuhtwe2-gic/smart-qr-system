import client from './client';

export const listSuppliers = (params) => client.get('/suppliers', { params }).then((r) => r.data);
export const getSupplier = (id) => client.get(`/suppliers/${id}`).then((r) => r.data.data);
export const createSupplier = (payload) => client.post('/suppliers', payload).then((r) => r.data.data);
export const updateSupplier = (id, payload) => client.put(`/suppliers/${id}`, payload).then((r) => r.data.data);
export const deleteSupplier = (id) => client.delete(`/suppliers/${id}`).then((r) => r.data);

export const listStock = (params) => client.get('/warehouse/stock', { params }).then((r) => r.data);
export const listStockMovements = (itemId, params) => client.get(`/warehouse/stock/${itemId}/movements`, { params }).then((r) => r.data);

export const listPurchases = (params) => client.get('/warehouse/purchases', { params }).then((r) => r.data);
export const getPurchase = (id) => client.get(`/warehouse/purchases/${id}`).then((r) => r.data.data);
export const createPurchase = (payload) => client.post('/warehouse/purchases', payload).then((r) => r.data.data);
export const listAdjustments = (params) => client.get('/warehouse/adjustments', { params }).then((r) => r.data);
export const getAdjustment = (id) => client.get(`/warehouse/adjustments/${id}`).then((r) => r.data.data);
export const createAdjustment = (payload) => client.post('/warehouse/adjustments', payload).then((r) => r.data.data);

export const listExpenses = (params) => client.get('/warehouse/expenses', { params }).then((r) => r.data);
export const listExpenseCategories = () => client.get('/warehouse/expenses/categories').then((r) => r.data.data);
export const createExpense = (payload) => client.post('/warehouse/expenses', payload).then((r) => r.data.data);
export const updateExpense = (id, payload) => client.put(`/warehouse/expenses/${id}`, payload).then((r) => r.data.data);
export const deleteExpense = (id) => client.delete(`/warehouse/expenses/${id}`).then((r) => r.data);
