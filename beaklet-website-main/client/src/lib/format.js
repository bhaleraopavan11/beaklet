/** 375300 (paise) -> "₹3,753" */
export function inr(paise) {
  return '₹' + Math.max(0, Math.round((paise || 0) / 100)).toLocaleString('en-IN');
}

/** 375300 -> "₹3,753.00": cart, checkout, orders and the gift box show paise, as the old shop did. */
export function inr2(paise) {
  const rupees = Math.max(0, Math.round(paise || 0)) / 100;
  return '₹' + rupees.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export const GIFT_WRAP_PAISE = 10000; // keep in step with server/src/lib/pricing.js

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const isTouch = () =>
  typeof window !== 'undefined' && window.matchMedia('(hover: none), (pointer: coarse)').matches;
