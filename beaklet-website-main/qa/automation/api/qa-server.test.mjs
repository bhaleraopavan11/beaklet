// Server-level QA checks that the developer's suite does not cover: access matrix, parallel requests,
// webhook edge cases, outages. Runs on a throw-away in-memory database with a pretend Razorpay
// (the developer's test-support harness). Never point it at a real database: startShop() removes MONGODB_URI.
//   node --test qa/automation/api/*.test.mjs      (after "npm ci")
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { hashPassword } from '../../../server/src/lib/password.js';
import { Order } from '../../../server/src/models/Order.js';
import { Product } from '../../../server/src/models/Product.js';
import { User } from '../../../server/src/models/User.js';
import { checkout, fakeRazorpay, phone } from '../../../server/test-support/money.js';
import { address, KEY_SECRET, sign, startShop } from '../../../server/test-support/shop.js';

let shop;
let fake;
let admin;
let customer;
before(async () => {
  shop = await startShop();
  fake = await fakeRazorpay();
  ({ cookie: admin } = await shop.signIn('qa-admin@example.com', 'admin'));
  ({ cookie: customer } = await shop.signIn('qa-customer@example.com'));
});
after(async () => shop?.stop());
beforeEach(async () => setStock(100));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const setStock = (stock) => Product.updateOne({ slug: 'beaklet-kyoto' }, { $set: { trackStock: true, stock, inStock: true } });
const stockNow = async () => (await Product.findOne({ slug: 'beaklet-kyoto' })).stock;
const post = (path, body, options) => shop.call('POST', path, { body, ...options });
const order = (number) => Order.findOne({ number });

async function placed(over) {
  const res = await post('/orders', checkout(over));
  assert.equal(res.status, 201, res.body.error);
  return res.body;
}
const proof = (o, paymentId = `pay_${o.number}`) => ({
  accessToken: o.accessToken,
  razorpay_order_id: o.razorpay.orderId,
  razorpay_payment_id: paymentId,
  razorpay_signature: sign(`${o.razorpay.orderId}|${paymentId}`, KEY_SECRET),
});
const captured = (o, over = {}) =>
  shop.webhook('payment.captured', {
    payment: { entity: { id: `pay_${o.number}`, order_id: o.razorpay.orderId, amount: o.totalPaise, currency: 'INR', ...over } },
  });

test('[API-ADMIN-01] every admin route refuses visitors (401) and customers (403)', async () => {
  const id = '0123456789abcdef01234567';
  const routes = [
    ['GET', '/admin/summary'], ['GET', '/admin/orders'], ['GET', '/admin/orders/export.csv'], ['GET', '/admin/orders/BK-1'],
    ['PATCH', '/admin/orders/BK-1'], ['POST', '/admin/orders/BK-1/notes'], ['POST', '/admin/orders/BK-1/refund'],
    ['POST', `/admin/orders/BK-1/refunds/${id}/check`], ['GET', '/admin/products'], ['POST', '/admin/products'],
    ['GET', `/admin/products/${id}`], ['PUT', `/admin/products/${id}`], ['DELETE', `/admin/products/${id}`], ['POST', '/admin/uploads'],
    ['GET', '/admin/coupons'], ['POST', '/admin/coupons'], ['PUT', `/admin/coupons/${id}`], ['DELETE', `/admin/coupons/${id}`],
    ['GET', '/admin/customers'], ['GET', `/admin/customers/${id}`], ['GET', '/admin/reviews'], ['PATCH', `/admin/reviews/${id}`],
    ['DELETE', `/admin/reviews/${id}`], ['GET', '/admin/messages'], ['PATCH', `/admin/messages/${id}`], ['DELETE', `/admin/messages/${id}`],
    ['GET', `/admin/messages/${id}/photos/0`], ['GET', '/admin/subscribers'], ['GET', '/admin/subscribers/export.csv'],
    ['GET', '/admin/carts'], ['GET', '/admin/settings'], ['PUT', '/admin/settings'],
  ];
  for (const [method, path] of routes) {
    const body = method === 'GET' ? undefined : {};
    assert.equal((await shop.call(method, path, { body })).status, 401, `visitor ${method} ${path}`);
    assert.equal((await shop.call(method, path, { body, cookie: customer })).status, 403, `customer ${method} ${path}`);
  }
});

test('[API-AUTH-01] a customer cannot make themselves an admin', async () => {
  await shop.call('PUT', '/account/details', { cookie: customer, body: { firstName: 'Q', role: 'admin' } });
  assert.equal((await User.findOne({ email: 'qa-customer@example.com' })).role, 'customer');
  assert.equal((await shop.call('GET', '/admin/summary', { cookie: customer })).status, 403);
});

test('[API-IDOR-01] your own order token does not open another order or its invoice', async () => {
  const a = await placed();
  const b = await placed({ shipping: address({ phone: phone() }) });
  for (const path of [`/orders/${b.number}?token=${a.accessToken}`, `/orders/${b.number}/invoice.pdf?token=${a.accessToken}`]) {
    assert.equal((await shop.call('GET', path)).status, 404, path);
  }
});

test('[API-DATA-01] public product data hides stock figures and internal fields', async () => {
  for (const p of (await shop.call('GET', '/products')).body) {
    for (const key of ['stock', 'lowStockAt', 'holds', 'wpId']) assert.equal(key in p, false, `${p.slug}.${key}`);
  }
});

test('[API-HDR-01] security headers and cookie flags are set', async () => {
  const res = await shop.call('GET', '/products');
  assert.ok(res.headers.get('content-security-policy'));
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.ok(res.headers.get('strict-transport-security'));
  await User.create({ email: 'qa-login@example.com', passwordHash: await hashPassword('a-long-password') });
  const login = await post('/auth/login', { email: 'qa-login@example.com', password: 'a-long-password' });
  assert.match(login.headers.get('set-cookie'), /HttpOnly/i);
  assert.match(login.headers.get('set-cookie'), /SameSite=Lax/i);
});

test('[API-ERR-01] malformed and oversized bodies get clean 4xx answers', async () => {
  const bad = await shop.call('POST', '/orders', { raw: '{"items":' });
  assert.equal(bad.status, 400);
  assert.doesNotMatch(bad.body.error, /\bat\s|node_modules|SyntaxError/);
  assert.equal((await shop.call('POST', '/orders', { raw: `{"note":"${'x'.repeat(150_000)}"}` })).status, 413);
});

test('[API-INJ-01] database operators in input are treated as plain text', async () => {
  assert.deepEqual((await shop.call('GET', '/products?type[$ne]=x')).body, []);
  assert.equal((await post('/orders/quote', { items: [{ slug: { $ne: null }, quantity: 1 }] })).status, 400);
});

test('[API-RATE-01] one visitor cannot place unlimited orders', async () => {
  const headers = { 'X-Forwarded-For': '203.0.113.7' };
  let status;
  for (let i = 0; i < 41; i += 1) status = (await post('/orders', {}, { headers })).status;
  assert.equal(status, 429);
});

test('[INV-RACE-01] eight buyers at the same moment cannot oversell three pens', async () => {
  await setStock(3);
  const results = await Promise.all(Array.from({ length: 8 }, () => post('/orders', checkout())));
  assert.equal(results.filter((r) => r.status === 201).length, 3);
  assert.equal(await stockNow(), 0);
});

test('[COUPON-RACE-01] parallel orders from one person redeem a coupon only once', async () => {
  const email = 'qa-coupon@example.com';
  const results = await Promise.all(
    Array.from({ length: 6 }, () => post('/orders', checkout({ customer: { email }, couponCode: 'BEAKLET10' })))
  );
  assert.equal(results.filter((r) => r.status === 201).length, 1);
});

test('[COD-RACE-01] parallel cash-on-delivery orders cannot exceed the open-order limit', async () => {
  const email = 'qa-cod@example.com';
  await Promise.all(Array.from({ length: 6 }, () => post('/orders', checkout({ customer: { email } }))));
  assert.ok((await Order.countDocuments({ 'customer.email': email })) <= 3);
});

test('[PAY-RACE-01] refunds sent at the same moment never exceed the amount paid', async () => {
  const o = await placed({ paymentMethod: 'razorpay' });
  assert.equal((await post(`/orders/${o.number}/verify`, proof(o))).body.status, 'processing');
  const results = await Promise.all(
    [200000, 200001, 200002].map((amountPaise) => post(`/admin/orders/${o.number}/refund`, { amountPaise }, { cookie: admin }))
  );
  assert.equal(results.filter((r) => r.status === 200).length, 1);
  assert.ok((await order(o.number)).refundedPaise <= o.totalPaise);
});

test('[PAY-RACE-02] an admin cancel racing the payment webhook keeps money and stock consistent', async () => {
  for (let round = 0; round < 5; round += 1) {
    await setStock(10);
    const o = await placed({ paymentMethod: 'razorpay' });
    const [, hook] = await Promise.all([
      shop.call('PATCH', `/admin/orders/${o.number}`, { cookie: admin, body: { status: 'cancelled' } }),
      captured(o),
    ]);
    const saved = await order(o.number);
    if (hook.status === 200) assert.ok(saved.payment.paidAt, 'the payment was recorded');
    assert.equal((await stockNow()) + (saved.stockTaken ? 1 : 0), 10, `status ${saved.status}`);
  }
});

test('[PAY-WEBHOOK-01] a capture in another currency does not mark the order paid', async () => {
  const o = await placed({ paymentMethod: 'razorpay' });
  await captured(o, { currency: 'USD' });
  assert.equal((await order(o.number)).status, 'pending');
});

test('[PAY-OWN-01] a payment that belongs to another order cannot pay this one', async () => {
  const o = await placed({ paymentMethod: 'razorpay' });
  fake.payments.pay_other = { id: 'pay_other', status: 'captured', amount: o.totalPaise, currency: 'INR', order_id: 'order_someone_else' };
  const res = await post(`/orders/${o.number}/verify`, proof(o, 'pay_other'));
  assert.equal(res.body.status, 'pending');
});

test('[REL-ADMIN-01] a refused status change does not half-save the form', async () => {
  const o = await placed();
  await shop.call('PATCH', `/admin/orders/${o.number}`, { cookie: admin, body: { status: 'completed' } });
  const res = await shop.call('PATCH', `/admin/orders/${o.number}`, { cookie: admin, body: { status: 'processing', trackingNumber: 'QA123' } });
  assert.equal(res.status, 400);
  assert.ok(!(await order(o.number)).shipment?.trackingNumber, 'tracking number was saved although the request failed');
});

test('[REL-CRASH-01] a database hiccup while emailing does not cause an unhandled rejection (server crash)', async (t) => {
  const o = await placed();
  await sleep(300); // let the order emails finish first
  const unhandled = [];
  const listen = (reason) => unhandled.push(reason?.message);
  process.on('unhandledRejection', listen);
  t.mock.method(Order, 'updateOne', () => Promise.reject(new Error('database hiccup')));
  await shop.call('PATCH', `/admin/orders/${o.number}`, { cookie: admin, body: { status: 'completed' } });
  await sleep(300);
  process.off('unhandledRejection', listen);
  assert.deepEqual(unhandled, []);
});

// Keep last: it closes the database connection.
test('[API-HEALTH-01] the health check reports a database outage', async () => {
  await Order.db.close();
  const res = await shop.call('GET', '/health');
  assert.notEqual(res.status, 200, 'health says "ok" while the database is disconnected');
});
