import client from './client';

export const getManagementSettings = () => client.get('/settings/Management').then((r) => r.data.data.Management);

/** Multipart update (logo), sent as POST with _method=PUT. */
export const updateManagementSettings = (payload) => {
  const form = new FormData();
  Object.entries({ ...payload, _method: 'PUT' }).forEach(([key, value]) => {
    if (value === undefined || value === null) {
      return;
    }
    form.append(key, typeof value === 'boolean' ? (value ? '1' : '0') : value);
  });
  return client.post('/settings/Management', form).then((r) => r.data.data.Management);
};
