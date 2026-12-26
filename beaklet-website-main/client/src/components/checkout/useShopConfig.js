import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';

/** Which ways of paying are switched on. Null until the server has answered. */
export function useShopConfig() {
  const [config, setConfig] = useState(null);
  useEffect(() => {
    let stale = false;
    api
      .config()
      .then((c) => !stale && setConfig(c))
      // if we cannot tell, offer cash on delivery only: it cannot leave anyone half-paid
      .catch(() => !stale && setConfig({ razorpayReady: false, codEnabled: true }));
    return () => {
      stale = true;
    };
  }, []);
  return config;
}
