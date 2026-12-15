import axios from 'axios';
import shopClient from './client';

export const MAIN_ADMIN_TOKEN_KEY = 'smartqr_main_admin_token';

// Separate client and token: Main Admin never shares credentials with the shop admin.
const client = axios.create({
  baseURL: `${shopClient.defaults.baseURL}/main-admin`,
  headers: { Accept: 'application/json' },
});

client.interceptors.request.use((config) => {
  const token = localStorage.getItem(MAIN_ADMIN_TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

client.interceptors.response.use(
  (response) => response,
  (error) => {
    const isLogin = error.config?.url?.includes('/auth/login');
    if ([401, 403].includes(error.response?.status) && !isLogin) {
      localStorage.removeItem(MAIN_ADMIN_TOKEN_KEY);
      window.dispatchEvent(new Event('main-admin:logout'));
    }
    return Promise.reject(error);
  },
);

export const login = (email, password) =>
  client.post('/auth/login', { email, password }).then((r) => r.data.data);

export const logout = () => client.post('/auth/logout');

export const fetchMe = () => client.get('/auth/me').then((r) => r.data.data.user);

export const fetchDashboard = () => client.get('/dashboard').then((r) => r.data.data);

export const listShopAdmins = (search = '') =>
  client.get('/shop-admins', { params: search ? { search } : {} }).then((r) => r.data.data);

export const createShopAdmin = (payload) => client.post('/shop-admins', payload).then((r) => r.data.data);

export const updateShopAdminName = (id, name, phone = '') =>
  client.patch(`/shop-admins/${id}/name`, { name, phone }).then((r) => r.data.data);

export const resetShopAdminPassword = (id, password) => client.post(`/shop-admins/${id}/reset-password`, { password });

export const setShopAdminActive = (id, isActive) =>
  client.patch(`/shop-admins/${id}/status`, { is_active: isActive }).then((r) => r.data.data);

export const deleteShopAdmin = (id) => client.delete(`/shop-admins/${id}`);

export const listPackages = (search = '') =>
  client.get('/packages', { params: search ? { search } : {} }).then((r) => r.data.data);

export const assignPackage = (shopId, packageKey) =>
  client.put(`/shops/${shopId}/package`, { package_key: packageKey }).then((r) => r.data.data);

export const updatePackageExpiry = (shopId, expiresAt) =>
  client.put(`/shops/${shopId}/package/expiry`, { expires_at: expiresAt }).then((r) => r.data.data);

export const renewPackage = (shopId, expiresAt) =>
  client.post(`/shops/${shopId}/package/renew`, { expires_at: expiresAt }).then((r) => r.data.data);

export const setPackageStatus = (shopId, status) =>
  client.patch(`/shops/${shopId}/package/status`, { status }).then((r) => r.data.data);

export const fetchPackageHistory = (shopId) => client.get(`/shops/${shopId}/package-history`).then((r) => r.data.data);
