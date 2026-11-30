import { useEffect, useState } from 'react';
import { getShopSettings } from '../api/settings';

/** Shop name + logo for the admin shell. Falls back to the product name. */
export default function useBranding() {
  const [branding, setBranding] = useState({ name: 'Smart QR Menu', logoUrl: '' });

  useEffect(() => {
    let active = true;
    getShopSettings()
      .then((shop) => {
        if (active && shop) {
          setBranding({ name: shop.name, logoUrl: shop.logo_url || '' });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return branding;
}
