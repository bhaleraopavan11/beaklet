import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { track } from '../lib/analytics.js';

/** A page view on every address change. ("Add to cart" is tracked by the cart itself, in ShopContext.) */
export function useShopAnalytics() {
  const { pathname } = useLocation();

  useEffect(() => {
    // the key in a restore or order link stays out of the reports
    const path = pathname.replace(/^(\/cart\/restore|\/order-placed|\/my-account\/[^/]+)\/.*/, '$1/');
    track('page_view', { page_path: path, page_location: window.location.origin + path, page_title: document.title });
  }, [pathname]);
}
