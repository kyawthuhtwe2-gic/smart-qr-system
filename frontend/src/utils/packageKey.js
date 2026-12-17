const PACKAGE_KEYS = ['silver', 'gold'];

export function resolvePackageKey(serverPackageKey) {
  if (PACKAGE_KEYS.includes(serverPackageKey)) {
    return serverPackageKey;
  }

  if (serverPackageKey !== null && serverPackageKey !== undefined && serverPackageKey !== '') {
    return null;
  }

  return 'silver';
}
