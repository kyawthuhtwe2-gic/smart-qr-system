/**
 * Permissions an admin can give an employee. Keys match the backend PackageFeatures::PERMISSIONS.
 * `editKey` is the matching edit permission (edit includes view).
 */
export const PERMISSION_OPTIONS = [
  { key: 'sales', label: 'Sales' },
  { key: 'sales_history', label: 'Sales history' },
  { key: 'warehouse', label: 'Warehouse' },
  { key: 'expenses', label: 'Expenses' },
  { key: 'employees', label: 'Employees' },
  { key: 'reports', label: 'Reports' },
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'categories', label: 'Categories', editKey: 'categories_edit' },
  { key: 'items', label: 'Items', editKey: 'items_edit' },
  { key: 'qr_codes', label: 'QR codes', editKey: 'qr_codes_edit' },
  { key: 'shop_settings', label: 'Shop setting', editKey: 'shop_settings_edit' },
  { key: 'business_card', label: 'Business card', editKey: 'business_card_edit' },
  { key: 'customize', label: 'Customize', editKey: 'customize_edit' },
];

/** True for admins, or for employees holding at least one of the permissions (edit includes view). */
export function hasAnyPermission(user, keys) {
  if (user?.role === 'admin') {
    return true;
  }
  const held = new Set(user?.permissions || []);
  PERMISSION_OPTIONS.forEach(({ key, editKey }) => editKey && held.has(editKey) && held.add(key));
  return keys.some((key) => held.has(key));
}
