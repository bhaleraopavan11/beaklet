// Spreadsheet export of orders.
import { otherGateway } from './gateway.js';

/** A cell starting with = + - @ is run as a formula by Excel; a leading apostrophe keeps it as text. */
export function csvCell(value) {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const rupees = (paise) => ((paise || 0) / 100).toFixed(2);

// "2026-04-01 01:30:00": Indian time, and a form spreadsheets read as a date.
const date = (value) => value && new Date(value).toLocaleString('sv-SE', { timeZone: 'Asia/Kolkata' });

const COLUMNS = [
  ['Order', (o) => o.number],
  ['Date', (o) => date(o.createdAt)],
  ['Status', (o) => o.status],
  ['Payment', (o) => otherGateway(o) || o.paymentMethod],
  ['Paid on', (o) => date(o.payment?.paidAt)],
  ['Invoice', (o) => o.invoiceNumber],
  ['Name', (o) => o.customer?.name],
  ['Email', (o) => o.customer?.email],
  ['Phone', (o) => o.customer?.phone],
  ['Address', (o) => [o.shipping?.line1, o.shipping?.line2].filter(Boolean).join(', ')],
  ['City', (o) => o.shipping?.city],
  ['State', (o) => o.shipping?.state],
  ['PIN', (o) => o.shipping?.pincode],
  ['Items', (o) => o.lines.map((l) => `${l.quantity} x ${l.name}${l.nib ? ` (${l.nib})` : ''}`).join('; ')],
  ['Coupon', (o) => o.coupon?.code],
  ['Subtotal', (o) => rupees(o.subtotalPaise)],
  ['Discount', (o) => rupees(o.discountPaise)],
  ['Gift wrap', (o) => rupees(o.giftWrapPaise)],
  ['Total', (o) => rupees(o.totalPaise)],
  ['CGST', (o) => rupees(o.tax?.cgstPaise)],
  ['SGST', (o) => rupees(o.tax?.sgstPaise)],
  ['IGST', (o) => rupees(o.tax?.igstPaise)],
  ['Refunded', (o) => rupees(o.refundedPaise)],
  ['Tracking', (o) => o.shipment?.trackingNumber],
  ['Customer note', (o) => o.note],
];

export function ordersCsv(orders) {
  const rows = [COLUMNS.map(([title]) => title), ...orders.map((o) => COLUMNS.map(([, get]) => get(o)))];
  // The leading mark makes Excel read the file as UTF-8 (names in Hindi, etc.).
  return `\uFEFF${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`;
}
