/** Permissions an admin can give an employee. Keys match the backend PackageFeatures::PERMISSIONS. */
export const PERMISSION_OPTIONS = [
  { key: 'sales', label: 'Sales' },
  { key: 'sales_history', label: 'Sales history' },
  { key: 'warehouse', label: 'Warehouse' },
  { key: 'expenses', label: 'Expenses' },
  { key: 'employees', label: 'Employees' },
  { key: 'reports', label: 'Reports' },
  { key: 'gold', label: 'Gold package (view only)' },
  { key: 'gold_edit', label: 'Gold package (edit)' },
];

export const permissionLabel = (key) => PERMISSION_OPTIONS.find((p) => p.key === key)?.label || key;

/** True for admins, or for employees holding at least one of the permissions. */
export function hasAnyPermission(user, keys) {
  if (user?.role === 'admin') {
    return true;
  }
  // Edit access includes view access.
  const held = [...(user?.permissions || [])];
  if (held.includes('gold_edit')) {
    held.push('gold');
  }
  return keys.some((key) => held.includes(key));
}
