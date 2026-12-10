/**
 * Permissions an admin can give an employee. Keys match backend PackageFeatures::PERMISSIONS.
 * Features expose only the CRUD operations supported by their current API.
 */
export const PERMISSION_OPTIONS = [
  { key: 'sales', label: 'Sales', insertKey: 'sales_insert', updateKey: 'sales_update', legacyEditKey: 'sales_edit' },
  { key: 'sales_all', label: 'All sales' },
  { key: 'sales_history', label: 'Sales history', insertKey: 'sales_history_insert', legacyEditKey: 'sales_history_edit' },
  { key: 'warehouse', label: 'Warehouse', insertKey: 'warehouse_insert', updateKey: 'warehouse_update', deleteKey: 'warehouse_delete', legacyEditKey: 'warehouse_edit' },
  { key: 'expenses', label: 'Expenses', insertKey: 'expenses_insert', updateKey: 'expenses_update', deleteKey: 'expenses_delete', legacyEditKey: 'expenses_edit' },
  { key: 'employees', label: 'Employees', insertKey: 'employees_insert', updateKey: 'employees_update', deleteKey: 'employees_delete', legacyEditKey: 'employees_edit' },
  { key: 'reports', label: 'Reports', updateKey: 'reports_update', updateLabel: 'Export reports', legacyEditKey: 'reports_edit' },
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'categories', label: 'Categories', insertKey: 'categories_insert', updateKey: 'categories_update', deleteKey: 'categories_delete', legacyEditKey: 'categories_edit' },
  { key: 'items', label: 'Items', insertKey: 'items_insert', updateKey: 'items_update', deleteKey: 'items_delete', legacyEditKey: 'items_edit' },
  { key: 'qr_codes', label: 'QR codes', insertKey: 'qr_codes_insert', updateKey: 'qr_codes_update', deleteKey: 'qr_codes_delete', legacyEditKey: 'qr_codes_edit' },
  { key: 'shop_settings', label: 'Shop setting', updateKey: 'shop_settings_update', legacyEditKey: 'shop_settings_edit' },
  { key: 'business_card', label: 'Business card', updateKey: 'business_card_update', legacyEditKey: 'business_card_edit' },
  { key: 'customize', label: 'Customize', updateKey: 'customize_update', legacyEditKey: 'customize_edit' },
  { key: 'package', label: 'Package', insertKey: 'package_buy', insertLabel: 'Buy package' },
];

const ACTIONS = ['insert', 'update', 'delete'];

/** Converts old combined edit permissions to the CRUD keys shown in the dialog. */
export function normalizePermissions(permissions = []) {
  const held = new Set(permissions);
  PERMISSION_OPTIONS.forEach((option) => {
    if (option.legacyEditKey && held.delete(option.legacyEditKey)) {
      held.add(option.key);
      ACTIONS.forEach((action) => {
        const actionKey = option[`${action}Key`];
        if (actionKey) {
          held.add(actionKey);
        }
      });
    }

    if (ACTIONS.some((action) => option[`${action}Key`] && held.has(option[`${action}Key`]))) {
      held.add(option.key);
    }
  });
  return [...held];
}

/** True for admins or employees holding at least one requested permission. */
export function hasAnyPermission(user, keys) {
  if (user?.role === 'admin') {
    return true;
  }
  const held = new Set(normalizePermissions(user?.permissions || []));
  if (held.has('sales_all')) {
    held.add('sales');
  }
  return keys.some((key) => held.has(key));
}
