import { useEffect } from 'react';
import { api } from '../../lib/api.js';
import { isEmail } from './useQuote.js';

/**
 * Remember the cart for a reminder email: only once the address is complete,
 * and never after the person has said "No Thanks".
 */
export function useCartCapture(email, items, couponCode, optedOut) {
  const key = JSON.stringify([email.trim(), items, couponCode]);
  useEffect(() => {
    if (optedOut || !isEmail(email) || !items.length) return undefined;
    const timer = setTimeout(() => {
      api.captureCart(email.trim(), items, couponCode).catch(() => {}); // a reminder is never worth an error message
    }, 1500);
    return () => clearTimeout(timer);
  }, [key, optedOut]); // eslint-disable-line react-hooks/exhaustive-deps
}
