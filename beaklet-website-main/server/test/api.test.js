// Run with:  npm test
// The basics the shop depends on: catalogue, quote, checkout validation, forms, locked admin.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Order } from '../src/models/Order.js';
import { Product } from '../src/models/Product.js';
import { seedProducts } from '../src/seed.js';
import { address, startShop } from '../test-support/shop.js';
import { checkout } from '../test-support/money.js';

let shop;
before(async () => (shop = await startShop()));
after(async () => shop?.stop());

const get = (path, options) => shop.call('GET', path, options);
const post = (path, body, options) => shop.call('POST', path, { body, ...options });
const quote = (items, extra) => post('/orders/quote', { items, ...extra });

test('catalogue lists the three pens and the gift box, never drafts', async () => {
  const { body } = await get('/products');
  assert.equal(body.length, 4);
  assert.deepEqual(body.filter((p) => p.type === 'pen').map((p) => p.slug), ['beaklet-hornbill', 'beaklet-kyoto', 'beaklet-santorini']);
  assert.equal(body[0].pricePaise, 375300);
  assert.equal(body[0].stock, undefined);
});

test('unknown or draft product is a 404, but an admin may look at a draft', async () => {
  assert.equal((await get('/products/nope')).status, 404);
  assert.equal((await get('/products/beaklet-mumbai')).status, 404);
  const { cookie } = await shop.signIn('boss@example.com', 'admin');
  assert.equal((await get('/products/beaklet-mumbai', { cookie })).status, 200);
});

test('quote prices the cart on the server, with gift wrap and tax that adds up', async () => {
  const { body } = await quote([{ slug: 'beaklet-kyoto', quantity: 2, nib: 'F', giftWrap: true }], { state: 'Maharashtra' });
  assert.equal(body.subtotalPaise, 750600);
  assert.equal(body.giftWrapPaise, 20000);
  assert.equal(body.totalPaise, 770600);
  const tax = 770600 - Math.round((770600 * 100) / 118);
  // CGST and SGST are always equal, so together they may differ from the exact 18% by one paisa.
  assert.equal(body.tax.cgstPaise, body.tax.sgstPaise);
  assert.ok(Math.abs(body.tax.cgstPaise + body.tax.sgstPaise - tax) <= 1);
  assert.equal(body.tax.igstPaise, 0);
  const away = await quote([{ slug: 'beaklet-kyoto', quantity: 1 }], { state: 'Karnataka' });
  assert.equal(away.body.tax.cgstPaise, 0);
  assert.equal(away.body.tax.igstPaise, 375300 - Math.round(37530000 / 118));
});

test('a price sent by the browser is ignored', async () => {
  const items = [{ slug: 'beaklet-hornbill', quantity: 1, pricePaise: 1, unitPricePaise: 1 }];
  const res = await post('/orders', checkout({ items, totalPaise: 1 }));
  assert.equal(res.status, 201);
  assert.equal(res.body.totalPaise, 375300);
  assert.equal(res.body.status, 'processing');
  const saved = await Order.findOne({ number: res.body.number });
  assert.equal(saved.lines[0].unitPricePaise, 375300);
});

test('order with missing details is refused with per-field messages', async () => {
  const res = await post('/orders', { customer: { email: 'x' }, shipping: {}, items: [{ slug: 'beaklet-kyoto', quantity: 1 }] });
  assert.equal(res.status, 400);
  for (const field of ['email', 'firstName', 'lastName', 'line1', 'city', 'state', 'pincode', 'phone', 'paymentMethod']) {
    assert.ok(res.body.fields[field], field);
  }
  const foreign = await post('/orders', checkout({ shipping: address({ state: 'Texas', country: 'US' }) }));
  assert.ok(foreign.body.fields.state && foreign.body.fields.country);
});

test('bad carts are refused', async () => {
  for (const items of [
    [],
    [null],
    [{ slug: 'nope', quantity: 1 }],
    [{ slug: 'gift-box', quantity: 1 }],
    [{ slug: 'beaklet-mumbai', quantity: 1 }], // draft, coming soon
    [{ slug: 'beaklet-kyoto', quantity: 0 }],
    [{ slug: 'beaklet-kyoto', quantity: 1.5 }],
    [{ slug: 'beaklet-kyoto', quantity: 100000 }],
    [{ slug: 'beaklet-kyoto', quantity: 1, nib: 'XXL' }],
    [{ slug: { $ne: '' }, quantity: 1 }],
    [{ slug: 'beaklet-kyoto', quantity: 1, inGiftBox: true }], // a box needs two
    [{ slug: 'beaklet-kyoto', quantity: 7, inGiftBox: true }],
  ]) {
    assert.equal((await quote(items)).status, 400, JSON.stringify(items));
  }
  const two = ['beaklet-kyoto', 'beaklet-hornbill'].map((slug) => ({ slug, quantity: 1, inGiftBox: true }));
  assert.equal((await quote(two)).status, 200);
});

test('seeding again keeps what the admin changed; --force resets it', async () => {
  await Product.updateOne({ slug: 'beaklet-santorini' }, { $set: { pricePaise: 100 } });
  await seedProducts({ quiet: true });
  assert.equal((await Product.findOne({ slug: 'beaklet-santorini' })).pricePaise, 100);
  await seedProducts({ quiet: true, force: true });
  assert.equal((await Product.findOne({ slug: 'beaklet-santorini' })).pricePaise, 375300);
});

test('newsletter sign-up: valid saved once, invalid refused', async () => {
  assert.equal((await post('/subscribe', { email: 'a@example.com' })).status, 200);
  assert.equal((await post('/subscribe', { email: 'a@example.com' })).status, 200);
  assert.equal((await post('/subscribe', { email: 'not-an-email' })).status, 400);
});

test('contact message needs name, email and message', async () => {
  assert.equal((await post('/messages', { kind: 'contact', name: 'A', email: 'a@example.com', message: 'Hello' })).status, 201);
  assert.equal((await post('/messages', { kind: 'contact', name: '', email: 'bad', message: '' })).status, 400);
});

test('config tells the browser what it needs and no secrets', async () => {
  const { body } = await get('/config');
  assert.equal(body.razorpayReady, true);
  assert.equal(body.codEnabled, true);
  assert.ok(!JSON.stringify(body).includes(process.env.RAZORPAY_KEY_SECRET));
});

test('admin routes are closed to visitors and customers', async () => {
  const { cookie } = await shop.signIn('someone@example.com');
  for (const path of ['/admin/orders', '/admin/products', '/admin/coupons', '/admin/settings', '/admin/summary', '/admin/orders/export.csv']) {
    assert.equal((await get(path)).status, 401, path);
    assert.equal((await get(path, { cookie })).status, 403, path);
  }
});

test('one pen shows the same GST halves as the live shop, and a gift box keeps its note', async () => {
  const { body: one } = await quote([{ slug: 'beaklet-kyoto', quantity: 1 }], { state: 'Maharashtra' });
  assert.deepEqual(one.tax, { cgstPaise: 28625, sgstPaise: 28625, igstPaise: 0 });
  const items = [
    { slug: 'beaklet-kyoto', quantity: 1, inGiftBox: true, giftNote: 'For you' },
    { slug: 'beaklet-hornbill', quantity: 1, inGiftBox: true },
  ];
  const { body: box } = await quote(items);
  assert.equal(box.lines[0].giftNote, 'For you');
});
