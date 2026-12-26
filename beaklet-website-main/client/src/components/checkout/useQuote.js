import { useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api.js';
import { previousOrder } from './orderStore.js';

/** What the server needs to know about each cart line. */
export const toOrderItems = (cart) =>
  cart.map((i) => ({
    slug: i.slug,
    nib: i.nib,
    quantity: i.quantity,
    giftWrap: Boolean(i.giftWrap),
    giftNote: i.giftNote || '',
    inGiftBox: Boolean(i.inGiftBox),
    ...(i.inGiftBox && i.boxId && { boxId: i.boxId }), // which pens go together
  }));

export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

/**
 * Trusted totals from the server, re-asked whenever the cart, coupon, email or state changes.
 * The last good answer stays on screen while a new one loads, so nothing jumps.
 */
export function useQuote(cart, { couponCode = '', email = '', state = '' } = {}) {
  const items = useMemo(() => toOrderItems(cart), [cart]);
  const previous = previousOrder(); // our own unpaid order must not count against this cart
  const extra = {
    ...(previous ? { previous } : {}),
    ...(couponCode ? { couponCode } : {}),
    ...(isEmail(email) ? { email: email.trim() } : {}), // decides "once per customer" coupons
    ...(state ? { state } : {}), // decides CGST+SGST or IGST
  };
  const key = JSON.stringify([items, extra]);
  const [result, setResult] = useState({ quote: null, loading: false, error: '' });

  useEffect(() => {
    if (!items.length) {
      setResult({ quote: null, loading: false, error: '' });
      return undefined;
    }
    let stale = false;
    setResult((s) => ({ ...s, loading: true, error: '' }));
    // a short wait, so typing an email address does not send a request per letter
    const timer = setTimeout(() => {
      api
        .quote(items, extra)
        .then((quote) => !stale && setResult({ quote, loading: false, error: '' }))
        .catch((e) => !stale && setResult((s) => ({ ...s, loading: false, error: e.message })));
    }, 250);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
    // `key` stands for the contents of `items` and `extra`
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  return { ...result, items };
}
