export const ROLE_PREFIXES = Object.freeze({
  admin: '/admin',
  assistance: '/assistance',
  staff: '/staff',
});

export function rolePrefixFor(role) {
  return ROLE_PREFIXES[role] || ROLE_PREFIXES.admin;
}

export function rolePrefixFromPath(pathname) {
  if (pathname === ROLE_PREFIXES.staff || pathname.startsWith(`${ROLE_PREFIXES.staff}/`)) {
    return ROLE_PREFIXES.staff;
  }
  if (pathname === ROLE_PREFIXES.assistance || pathname.startsWith(`${ROLE_PREFIXES.assistance}/`)) {
    return ROLE_PREFIXES.assistance;
  }
  return ROLE_PREFIXES.admin;
}

export function appendRolePath(prefix, path = '') {
  if (!path) {
    return prefix;
  }
  return `${prefix}${path.startsWith('/') ? path : `/${path}`}`;
}
