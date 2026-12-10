import client from './client';

export const listEmployees = (params) => client.get('/employees', { params }).then((r) => r.data);
export const getEmployee = (id) => client.get(`/employees/${id}`).then((r) => r.data.data);
export const createEmployee = (payload) => client.post('/employees', payload).then((r) => r.data.data);
export const updateEmployee = (id, payload) => client.put(`/employees/${id}`, payload).then((r) => r.data.data);
export const deleteEmployee = (id) => client.delete(`/employees/${id}`).then((r) => r.data);
