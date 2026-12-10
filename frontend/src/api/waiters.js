import client from './client';

export const listWaiters = (params) => client.get('/waiters', { params }).then((r) => r.data);
export const getWaiter = (id) => client.get(`/waiters/${id}`).then((r) => r.data.data);
export const createWaiter = (payload) => client.post('/waiters', payload).then((r) => r.data.data);
export const updateWaiter = (id, payload) => client.put(`/waiters/${id}`, payload).then((r) => r.data.data);
export const deleteWaiter = (id) => client.delete(`/waiters/${id}`).then((r) => r.data);
