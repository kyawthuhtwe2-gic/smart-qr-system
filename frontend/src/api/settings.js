import client from './client';

export const getShopSettings = () => client.get('/settings/shop').then((r) => r.data.data.shop);

/** Multipart update (logo), sent as POST with _method=PUT. */
export const updateShopSettings = (payload) => {
  const form = new FormData();
  Object.entries({ ...payload, _method: 'PUT' }).forEach(([key, value]) => {
    if (value === undefined || value === null) {
      return;
    }
    form.append(key, typeof value === 'boolean' ? (value ? '1' : '0') : value);
  });
  return client.post('/settings/shop', form).then((r) => r.data.data.shop);
};

/** Logo bytes via the API (auth + CORS headers), so the business card can embed it. */
export const getShopLogoBlob = () => client.get('/settings/shop/logo', { responseType: 'blob' }).then((r) => r.data);

/** Shop name + logo only. No login needed, used by the login screen. */
export const getPublicBranding = () => client.get('/public/branding').then((r) => r.data.data.shop);

export const getPackage = () => client.get('/settings/package').then((r) => r.data.data);
export const activatePackage = (productKey) => client.post('/settings/package/activate', { product_key: productKey }).then((r) => r.data.data);
export const syncMigrate = () => client.post('/settings/sync/migrate').then((r) => r.data.data);
export const syncAvailability = () => client.post('/settings/sync/availability').then((r) => r.data.data);
export const getSyncSummary = () => client.get('/settings/sync/summary').then((r) => r.data.data);
