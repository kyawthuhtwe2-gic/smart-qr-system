import { useEffect, useState } from 'react';
import { getManagementSettings } from '../api/settings';

/** Management currency code for formatting prices in admin screens. */
export default function useCurrency() {
  const [currency, setCurrency] = useState('USD');

  useEffect(() => {
    let active = true;
    getManagementSettings()
      .then((Management) => active && Management?.currency && setCurrency(Management.currency))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return currency;
}
