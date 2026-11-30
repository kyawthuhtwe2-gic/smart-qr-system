import { useEffect, useState } from 'react';
import { getManagementSettings } from '../api/settings';

/** Management name + logo for the admin shell. Falls back to the product name. */
export default function useBranding() {
  const [branding, setBranding] = useState({ name: 'Smart QR Menu', logoUrl: '' });

  useEffect(() => {
    let active = true;
    getManagementSettings()
      .then((Management) => {
        if (active && Management) {
          setBranding({ name: Management.name, logoUrl: Management.logo_url || '' });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return branding;
}
