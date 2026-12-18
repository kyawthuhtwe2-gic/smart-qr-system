/**
 * Permissions an admin can give an employee. Keys match backend PackageFeatures::PERMISSIONS.
 * Features expose only the CRUD operations supported by their current API.
 */
export const PERMISSION_OPTIONS = [
  { key: 'dashboard', label: 'Dashboard', description: 'View shop performance summaries' },
  { key: 'sales', label: 'Sales', description: 'Access point-of-sale and sales records', insertKey: 'sales_insert', updateKey: 'sales_update', legacyEditKey: 'sales_edit' },
  { key: 'sales_all', label: 'All sales', description: 'View sales made by other employees' },
  { key: 'sales_history', label: 'Sales history', description: 'View completed sales and invoices', insertKey: 'sales_history_insert', legacyEditKey: 'sales_history_edit' },
  { key: 'refunds', label: 'Refunds', description: 'Permission to record refunds to customers', insertKey: 'refunds_insert', insertLabel: 'Record refund' },
  { key: 'categories', label: 'Categories', description: 'View and manage product categories', insertKey: 'categories_insert', updateKey: 'categories_update', deleteKey: 'categories_delete', legacyEditKey: 'categories_edit' },
  { key: 'items', label: 'Items', description: 'View and manage menu items and prices', insertKey: 'items_insert', updateKey: 'items_update', deleteKey: 'items_delete', legacyEditKey: 'items_edit' },
  { key: 'warehouse', label: 'Warehouse', description: 'Access stock, purchase, and supplier records', insertKey: 'warehouse_insert', updateKey: 'warehouse_update', deleteKey: 'warehouse_delete', legacyEditKey: 'warehouse_edit' },
  { key: 'expenses', label: 'Expenses', description: 'View and manage shop expenses', insertKey: 'expenses_insert', updateKey: 'expenses_update', deleteKey: 'expenses_delete', legacyEditKey: 'expenses_edit' },
  { key: 'reports', label: 'Reports', description: 'View business reports; export access is controlled separately', updateKey: 'reports_update', updateLabel: 'Export reports', legacyEditKey: 'reports_edit' },
  { key: 'employees', label: 'Employees', description: 'View and manage employee accounts and access', insertKey: 'employees_insert', updateKey: 'employees_update', deleteKey: 'employees_delete', legacyEditKey: 'employees_edit' },
  { key: 'qr_codes', label: 'QR codes', description: 'View and manage tables and their QR codes', insertKey: 'qr_codes_insert', updateKey: 'qr_codes_update', deleteKey: 'qr_codes_delete', legacyEditKey: 'qr_codes_edit' },
  { key: 'shop_settings', label: 'Shop setting', description: 'View shop profile and settings; editing is separate', updateKey: 'shop_settings_update', legacyEditKey: 'shop_settings_edit' },
  { key: 'business_card', label: 'Business card', description: 'View the public business card; editing is separate', updateKey: 'business_card_update', legacyEditKey: 'business_card_edit' },
  { key: 'customize', label: 'Customize', description: 'View menu appearance settings; editing is separate', updateKey: 'customize_update', legacyEditKey: 'customize_edit' },
];

const ACTIONS = ['insert', 'update', 'delete'];

/** Feature key -> actions granted ('view' is implied). 'all' grants every action the feature has. */
const ROLE_PRESETS = [
  {
    id: 'cashier',
    label: 'Cashier',
    grants: { sales: ['insert'], sales_history: [], items: [] },
  },
  {
    id: 'manager',
    label: 'Manager',
    grants: {
      dashboard: [], sales: 'all', sales_all: [], sales_history: 'all', refunds: 'all', categories: 'all', items: 'all',
      warehouse: 'all', expenses: 'all', reports: 'all',
    },
  },
  {
    id: 'warehouse',
    label: 'Warehouse keeper',
    grants: { dashboard: [], items: [], warehouse: 'all' },
  },
  {
    id: 'accountant',
    label: 'Accountant',
    grants: { dashboard: [], sales_all: [], sales_history: [], expenses: 'all', reports: 'all' },
  },
  {
    id: 'full',
    label: 'Full access',
    grants: Object.fromEntries(PERMISSION_OPTIONS.map((option) => [option.key, 'all'])),
  },
];

/** Role shortcuts for the permissions dialog; each carries the full list of permission keys it selects. */
export const PERMISSION_PRESETS = ROLE_PRESETS.map(({ id, label, grants }) => {
  const keys = new Set();
  PERMISSION_OPTIONS.forEach((option) => {
    const granted = grants[option.key];
    if (!granted) {
      return;
    }
    keys.add(option.key);
    ACTIONS.forEach((action) => {
      const actionKey = option[`${action}Key`];
      if (actionKey && (granted === 'all' || granted.includes(action))) {
        keys.add(actionKey);
      }
    });
  });
  return { id, label, permissions: [...keys] };
});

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
  if (held.has('refunds')) {
    held.add('sales_history');
  }
  return keys.some((key) => held.has(key));
}
