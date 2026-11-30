import { useEffect, useState } from 'react';
import { getPublicBranding } from '../api/settings';

/** Shop name + logo for pre-login screens. `branding` stays null until loaded, or if no shop exists. No default values. */
export default function usePublicBranding() {
  const [branding, setBranding] = useState(null);

  useEffect(() => {
    let active = true;
    getPublicBranding()
      .then((shop) => {
        if (active && shop?.name) {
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
