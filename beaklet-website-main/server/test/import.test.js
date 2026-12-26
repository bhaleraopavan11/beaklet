// The move from WooCommerce, with invented people: money, statuses, running twice, and what it prints.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { connectDb, disconnectDb } from '../src/db.js';
import { toPaise } from '../src/import/convert.js';
import { fileSource, restSource } from '../src/import/source.js';
import { runImport } from '../src/import/woocommerce.js';
import { assertUnused, findCoupon } from '../src/lib/coupons.js';
import { Coupon, CouponClaim } from '../src/models/Coupon.js';
import { EmailLog } from '../src/models/EmailLog.js';
import { Order } from '../src/models/Order.js';
import { Review } from '../src/models/Review.js';
import { User } from '../src/models/User.js';
import { seedProducts } from '../src/seed.js';

const who = { first_name: 'Invented', last_name: 'Buyer', phone: '9000000000' };
const address = { ...who, address_1: '1 Made Up Road', city: 'Pune', state: 'MH', postcode: '411001', country: 'IN' };
const order = (id, over = {}) => ({
  id,
  number: String(id),
  status: 'completed',
  customer_id: 0,
  billing: { ...address, email: 'Guest@Example.com' },
  shipping: address,
  line_items: [
    { product_id: 9999, sku: 'BK-KYO', name: 'Beaklet Kyoto', quantity: 2, subtotal: '6361.02', subtotal_tax: '1144.98', meta_data: [{ key: 'Nib size', value: 'Extra fine' }] },
  ],
  total: '6755.40',
  discount_total: '636.10',
  discount_tax: '114.50',
  shipping_total: '0',
  shipping_tax: '0',
  tax_lines: [
    { rate_code: 'IN-MH-CGST-1', label: 'CGST', tax_total: '515.24', shipping_tax_total: '0' },
    { rate_code: 'IN-MH-SGST-1', label: 'SGST', tax_total: '515.24', shipping_tax_total: '0' },
  ],
  coupon_lines: [{ code: 'beaklet10' }],
  payment_method: 'razorpay',
  transaction_id: 'pay_invented1',
  date_created_gmt: '2025-03-01T10:00:00',
  date_modified_gmt: '2025-03-05T10:00:00',
  date_paid_gmt: '2025-03-01T10:01:00',
  refunds: [],
  ...over,
});

const DATA = {
  customers: [
    { id: 7, email: 'member@example.com', ...who, billing: address, shipping: address, date_created_gmt: '2024-01-01T00:00:00' },
    { id: 8, email: '' },
  ],
  orders: [
    order(501),
    order(502, { status: 'on-hold', customer_id: 7, coupon_lines: [], refunds: [{ id: 1, total: '-100.10' }] }),
    order(503, { status: 'trash' }),
    order(504, { status: 'cancelled', billing: { ...address, email: 'left@example.com' } }),
  ],
  reviews: [
    { id: 31, product_permalink: 'https://old.example/product/beaklet-kyoto/', reviewer: 'Invented', reviewer_email: 'guest@example.com', review: '<p>Writes &amp; glides</p>', rating: 5, status: 'approved', date_created_gmt: '2025-04-01T00:00:00' },
    { id: 32, product_name: 'Beaklet Kyoto', reviewer: 'Spam', reviewer_email: 'spam@example.com', review: 'buy', rating: 5, status: 'spam' },
  ],
};
const source = async (kind) => structuredClone(DATA[kind]);

before(async () => {
  delete process.env.MONGODB_URI;
  process.env.NODE_ENV = 'test';
  await connectDb();
  await Promise.all([Order.init(), User.init()]);
  await seedProducts({ quiet: true });
});
after(async () => disconnectDb());

test('money becomes paise without floating point mistakes', () => {
  const cases = { '3753.00': 375300, 1.005: 101, '0.29': 29, '-100.10': -10010, '12': 1200, '': 0, '19.999': 2000 };
  for (const [text, paise] of Object.entries(cases)) assert.equal(toPaise(text), paise, text);
  assert.throws(() => toPaise('12,50'));
});

test('a dry run counts and changes nothing', async () => {
  const counts = await runImport({ source });
  assert.equal(counts.orders.new, 3);
  assert.equal(counts.customers.new, 1);
  assert.equal(await Order.countDocuments(), 0);
  assert.equal(await User.exists({ email: 'member@example.com' }), null);
  assert.equal(await Review.countDocuments(), 0);
  assert.equal(await CouponClaim.countDocuments(), 0);
});

test('writing keeps money, status, date and owner; sends no email', async () => {
  const counts = await runImport({ source, write: true });
  assert.equal(counts.orders['skipped: status "trash"'], 1);

  const first = await Order.findOne({ wpId: 501 }).lean();
  assert.equal(first.status, 'completed');
  assert.equal(first.lines[0].unitPricePaise, 375300);
  assert.equal(first.lines[0].slug, 'beaklet-kyoto');
  assert.equal(first.lines[0].nib, 'EF');
  assert.equal(first.totalPaise, 675540);
  assert.equal(first.discountPaise, 75060);
  assert.deepEqual(first.tax, { cgstPaise: 51524, sgstPaise: 51524, igstPaise: 0 });
  assert.equal(first.shipping.state, 'Maharashtra');
  assert.equal(first.customer.email, 'guest@example.com');
  assert.equal(first.invoiceNumber, 'WC-501');
  assert.equal(first.createdAt.toISOString(), '2025-03-01T10:00:00.000Z');
  assert.equal(first.user, null);

  const member = await User.findOne({ email: 'member@example.com' }).lean();
  assert.equal(member.passwordHash, undefined);
  const second = await Order.findOne({ wpId: 502 }).lean();
  assert.equal(second.status, 'on_hold');
  assert.equal(String(second.user), String(member._id));
  assert.equal(second.refundedPaise, 10010);

  const review = await Review.findOne({ wpId: 31 }).lean();
  assert.equal(review.text, 'Writes & glides');
  assert.equal(await Review.countDocuments(), 1);
  assert.equal(await EmailLog.countDocuments(), 0);
});

test('a coupon used on the old shop cannot be used again', async () => {
  const coupon = await findCoupon('BEAKLET10');
  await assert.rejects(assertUnused(coupon, { email: 'guest@example.com' }), /already used/);
  await assertUnused(coupon, { email: 'left@example.com' }); // their order was cancelled
});

test('running it again adds nothing and keeps what was changed in the new shop', async () => {
  await Order.updateOne({ wpId: 501 }, { $set: { status: 'refunded' } }); // bumps updatedAt
  await Review.updateOne({ wpId: 31 }, { $set: { status: 'rejected' } });
  await User.updateOne({ email: 'member@example.com' }, { $set: { passwordHash: 'set-here', firstName: 'Changed' } });

  const counts = await runImport({ source, write: true });
  assert.equal(counts.orders['kept (changed in the new shop)'], 1);
  assert.equal(await Order.countDocuments(), 3);
  assert.equal(await User.countDocuments({ email: 'member@example.com' }), 1);
  assert.equal((await Order.findOne({ wpId: 501 })).status, 'refunded');
  assert.equal((await Review.findOne({ wpId: 31 })).status, 'rejected');
  assert.equal((await User.findOne({ email: 'member@example.com' })).firstName, 'Changed');
  assert.equal((await Coupon.findOne({ code: 'BEAKLET10' })).usedCount, 1);
});

test('exported files can be read; a broken one does not echo its contents', async () => {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'bk-imp-'));
  await fs.writeFile(path.join(folder, 'orders.json'), JSON.stringify([order(900)]));
  await fs.writeFile(path.join(folder, 'customers.json'), '[{"email":"secret@example.com",');
  const read = fileSource(folder);
  assert.equal((await read('orders')).length, 1);
  assert.deepEqual(await read('reviews'), []);
  await assert.rejects(read('customers'), (err) => !err.message.includes('secret'));
  await fs.rm(folder, { recursive: true, force: true });
});

test('the live shop is only read, page by page, over https', async () => {
  const asked = [];
  const fetchImpl = async (url, options) => {
    asked.push({ url, options });
    const page = Number(new URL(url).searchParams.get('page'));
    return { ok: true, json: async () => [{ id: page }], headers: new Headers({ 'x-wp-totalpages': '2' }) };
  };
  const rows = await restSource({ url: 'https://old.example/', key: 'k', secret: 's', fetchImpl })('orders');
  assert.deepEqual(rows.map((r) => r.id), [1, 2]);
  assert.ok(asked[0].url.startsWith('https://old.example/wp-json/wc/v3/orders?'));
  assert.equal(asked[0].options.method, undefined); // fetch's default: GET
  assert.throws(() => restSource({ url: 'http://old.example', key: 'k', secret: 's' }), /https/);
});

test('the command refuses to guess between looking and writing', async () => {
  const script = new URL('../src/import/woocommerce.js', import.meta.url);
  const run = promisify(execFile)(process.execPath, [fileURLToPath(script)]);
  await assert.rejects(run, (err) => err.stderr.includes('--dry-run'));
});
