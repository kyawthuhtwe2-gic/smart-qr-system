export const ROLE_PREFIXES = Object.freeze({
  admin: '/admin',
  employee: '/employee',
});

export function rolePrefixFor(role) {
  return ROLE_PREFIXES[role] || ROLE_PREFIXES.admin;
}

export function rolePrefixFromPath(pathname) {
  if (pathname === ROLE_PREFIXES.employee || pathname.startsWith(`${ROLE_PREFIXES.employee}/`)) {
    return ROLE_PREFIXES.employee;
  }
  return ROLE_PREFIXES.admin;
}

export function appendRolePath(prefix, path = '') {
  if (!path) {
    return prefix;
  }
  return `${prefix}${path.startsWith('/') ? path : `/${path}`}`;
}
