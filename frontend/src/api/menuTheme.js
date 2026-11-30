import client from './client';

export const getMenuTheme = () => client.get('/settings/menu-theme').then((r) => r.data.data.theme);
export const updateMenuTheme = (payload) => client.put('/settings/menu-theme', payload).then((r) => r.data.data.theme);
