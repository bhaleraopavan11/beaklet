// Documents for unusual orders: a Devanagari font when needed (BUG-010) and other gateways' names (BUG-011).
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { PassThrough } from 'node:stream';
import test from 'node:test';
import { toOrder } from '../../../server/src/import/orders.js';
import { ordersCsv } from '../../../server/src/lib/csv.js';
import { invoiceFonts, writeInvoice } from '../../../server/src/lib/invoice.js';
import { publicOrder } from '../../../server/src/lib/orderViews.js';

const store = { storeName: 'Beaklet', address: ['Mumbai – 400037'], gstin: '', phone: '', storeEmail: 'a@b.co' };
const order = (firstName) => ({
  number: 'BK-1',
  invoiceNumber: 'BKL-000001',
  createdAt: new Date(),
  customer: { email: 'a@b.co' },
  shipping: { firstName, city: 'Pune', state: 'Maharashtra' },
  lines: [{ name: 'Beaklet “Kyoto”', quantity: 1, unitPricePaise: 100 }],
  subtotalPaise: 100,
  totalPaise: 100,
});

test('[MIG-BUG011] an imported order paid through another gateway keeps that name', () => {
  const woo = {
    id: 7,
    status: 'completed',
    total: '10.00',
    payment_method: 'paytm',
    payment_method_title: 'Paytm',
    billing: { email: 'a@b.co', address_1: '1 Street', state: 'MH' },
    line_items: [{ name: 'Pen', quantity: 1, subtotal: '10.00' }],
  };
  const { order: imported } = toOrder(woo, { findProduct: () => undefined, userIds: new Map() });
  assert.equal(publicOrder(imported).gateway, 'Paytm');
  assert.match(ordersCsv([imported]).split('\n')[1], /Paytm/);
});

test('[INV-FONT-01] Latin invoices keep the built-in font; Hindi or Marathi names get an embedded one', () => {
  assert.equal(invoiceFonts(order('José'), store).regular, 'Helvetica');
  const fonts = invoiceFonts(order('आशा'), store);
  assert.match(fonts.regular, /NotoSansDevanagari_400Regular\.ttf$/);
  assert.ok(statSync(fonts.bold).size > 100_000);
});

test('[INV-FONT-02] a Devanagari invoice is written as a PDF with the font inside', async () => {
  const chunks = [];
  const out = new PassThrough();
  out.on('data', (c) => chunks.push(c));
  const done = new Promise((resolve) => out.on('end', resolve));
  writeInvoice(order('आशा'), store, out);
  await done;
  const pdf = Buffer.concat(chunks).toString('latin1');
  assert.ok(pdf.startsWith('%PDF'));
  assert.match(pdf, /\/BaseFont \/[A-Z]{6}\+NotoSansDevanagari/);
});
