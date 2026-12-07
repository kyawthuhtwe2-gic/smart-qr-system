const PACKAGE_KEYS = ['gold', 'double_gold'];

export function resolvePackageKey(serverPackageKey, configuredPackageKey) {
  if (PACKAGE_KEYS.includes(serverPackageKey)) {
    return serverPackageKey;
  }

  if (serverPackageKey !== null && serverPackageKey !== undefined && serverPackageKey !== '') {
    return null;
  }

  return PACKAGE_KEYS.includes(configuredPackageKey) ? configuredPackageKey : 'gold';
}
