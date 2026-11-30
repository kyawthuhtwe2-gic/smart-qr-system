import { useEffect, useState } from 'react';
import { getShopSettings } from '../api/settings';

/** Shop currency code for formatting prices in admin screens. */
export default function useCurrency() {
  const [currency, setCurrency] = useState('USD');

  useEffect(() => {
    let active = true;
    getShopSettings()
      .then((shop) => active && shop?.currency && setCurrency(shop.currency))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return currency;
}
