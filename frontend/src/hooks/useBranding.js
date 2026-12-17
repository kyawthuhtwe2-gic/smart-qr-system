import { useEffect, useState } from 'react';
import { getShopSettings } from '../api/settings';
import { resolvePackageKey } from '../utils/packageKey';

const BRANDING_EVENT = 'branding:updated';

const toBranding = (shop) => ({
  name: shop.name,
  logoUrl: shop.logo_url || '',
  packageKey: resolvePackageKey(shop.package_key),
  expiresAt: shop.package_expires_at || null,
  packageExpired: Boolean(shop.package_expires_at && Date.parse(shop.package_expires_at) <= Date.now()),
  loaded: true,
});

/** Call after Settings are saved so the sidebar, topbar and QR modal update without a reload. */
export function notifyBrandingUpdated(shop) {
  if (shop) {
    window.dispatchEvent(new CustomEvent(BRANDING_EVENT, { detail: toBranding(shop) }));
  }
}

export function notifyPackageUpdated(packageKey) {
  window.dispatchEvent(new CustomEvent(BRANDING_EVENT, {
    detail: { packageKey: resolvePackageKey(packageKey) },
  }));
}

/** Shop name + logo for the admin shell. Falls back to the product name. */
export default function useBranding() {
  const [branding, setBranding] = useState({ name: 'Smart QR Shop', logoUrl: '', packageKey: null, expiresAt: null, packageExpired: false, loaded: false });

  useEffect(() => {
    let active = true;
    let expiryTimer;
    const scheduleExpiry = (expiresAt) => {
      window.clearTimeout(expiryTimer);
      const expiry = expiresAt ? Date.parse(expiresAt) : NaN;
      if (!Number.isFinite(expiry)) {
        return;
      }

      const checkExpiry = () => {
        const remaining = expiry - Date.now();
        if (remaining <= 0) {
          if (active) {
            setBranding((current) => ({ ...current, packageExpired: true }));
          }
          return;
        }
        expiryTimer = window.setTimeout(checkExpiry, Math.min(remaining, 2147483647));
      };

      checkExpiry();
    };

    getShopSettings()
      .then((shop) => {
        if (active && shop) {
          setBranding(toBranding(shop));
          scheduleExpiry(shop.package_expires_at);
        } else if (active) {
          setBranding((current) => ({ ...current, loaded: true }));
        }
      })
      .catch(() => active && setBranding((current) => ({ ...current, loaded: true })));

    const onUpdated = (e) => {
      if (active) {
        setBranding((current) => ({ ...current, ...e.detail }));
        if (Object.hasOwn(e.detail, 'expiresAt')) {
          scheduleExpiry(e.detail.expiresAt);
        }
      }
    };
    window.addEventListener(BRANDING_EVENT, onUpdated);

    return () => {
      active = false;
      window.clearTimeout(expiryTimer);
      window.removeEventListener(BRANDING_EVENT, onUpdated);
    };
  }, []);

  return branding;
}
