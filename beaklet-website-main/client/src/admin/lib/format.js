// Money, dates and names, written the way an Indian shop owner reads them.

/** 375300 -> "₹3,753", 375350 -> "₹3,753.50". Negative amounts keep their sign. */
export function money(paise) {
  const p = Math.round(Number(paise) || 0);
  const decimals = p % 100 ? 2 : 0;
  return (p < 0 ? '-₹' : '₹') + (Math.abs(p) / 100).toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: 2 });
}

/**
 * Typed rupees -> whole paise, without ever multiplying a decimal
 * (19.99 * 100 is 1998.9999999999998 in JavaScript). Returns null if it is not an amount.
 */
export function rupeesToPaise(text) {
  const clean = String(text ?? '').replace(/[₹,\s]/g, '');
  const match = /^(\d{1,8})(?:\.(\d{0,2}))?$/.exec(clean);
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0'));
}

/** 375350 -> "3753.50", for putting a saved price back into its box. */
export function paiseToRupees(paise) {
  if (paise == null) return '';
  const p = Math.round(paise);
  const rest = p % 100;
  return `${Math.floor(p / 100)}${rest ? '.' + String(rest).padStart(2, '0') : ''}`;
}

const asDate = (v) => (v ? new Date(v) : null);
const valid = (d) => d && !Number.isNaN(d.getTime());

export function date(v) {
  const d = asDate(v);
  return valid(d) ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
}

export function dateTime(v) {
  const d = asDate(v);
  return valid(d) ? d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
}

/** "2026-12-24" for a date input, in the owner's own time zone. */
export function dateInput(v) {
  const d = asDate(v);
  if (!valid(d)) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const fullName = (p) => p?.name || [p?.firstName, p?.lastName].filter(Boolean).join(' ') || '';

export const plural = (n, one, many = `${one}s`) => `${Number(n).toLocaleString('en-IN')} ${n === 1 ? one : many}`;
