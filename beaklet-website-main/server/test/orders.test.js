// The life of an order: access, payment, webhooks, expiry, stock, refunds.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { expireUnpaidOrders } from '../src/lib/orderService.js';
import { Coupon, CouponClaim } from '../src/models/Coupon.js';
import { Order } from '../src/models/Order.js';
import { Product } from '../src/models/Product.js';
import { KEY_SECRET, sign, startShop } from '../test-support/shop.js';
import { checkout, fakeRazorpay } from '../test-support/money.js';

let shop;
let admin;
before(async () => {
  shop = await startShop();
  shop.razorpay = await fakeRazorpay(); // answers the payment look-ups too
  ({ cookie: admin } = await shop.signIn('boss@example.com', 'admin'));
});
after(async () => shop?.stop());
beforeEach(async () => setStock(100));

const setStock = (stock) => Product.updateOne({ slug: 'beaklet-kyoto' }, { $set: { trackStock: true, stock, inStock: true } });
const stockNow = async () => (await Product.findOne({ slug: 'beaklet-kyoto' })).stock;
const post = (path, body, options) => shop.call('POST', path, { body, ...options });
const order = (number) => Order.findOne({ number });
const LATER = () => Date.now() + 61 * 60 * 1000;

async function placeOnline(over) {
  const res = await post('/orders', checkout({ paymentMethod: 'razorpay', ...over }));
  assert.equal(res.status, 201);
  return res.body;
}
const proof = (placed, paymentId = `pay_${placed.number}`) => ({
  accessToken: placed.accessToken,
  razorpay_order_id: placed.razorpay.orderId,
  razorpay_payment_id: paymentId,
  razorpay_signature: sign(`${placed.razorpay.orderId}|${paymentId}`, KEY_SECRET),
});
const captured = (placed, over = {}) =>
  shop.webhook('payment.captured', {
    payment: { entity: { id: `pay_${placed.number}`, order_id: placed.razorpay.orderId, amount: placed.totalPaise, currency: 'INR', ...over } },
  });

test('an order can only be read with its token, by its owner or by an admin', async () => {
  const owner = await shop.signIn('owner@example.com');
  const stranger = await shop.signIn('stranger@example.com');
  const res = await post('/orders', checkout(), { cookie: owner.cookie });
  const { number, accessToken } = res.body;
  const read = (path, cookie) => shop.call('GET', `/orders/${number}${path}`, { cookie });
  assert.equal((await read('')).status, 404);
  assert.equal((await read('?token=wrong')).status, 404);
  assert.equal((await read('', stranger.cookie)).status, 404);
  assert.equal((await read('/invoice.pdf')).status, 404);
  const mine = await read(`?token=${accessToken}`);
  assert.equal(mine.status, 200);
  assert.equal(mine.body.accessTokenHash, undefined);
  assert.equal((await read('', owner.cookie)).status, 200);
  assert.equal((await read('', admin)).status, 200);
  const pdf = await read(`/invoice.pdf?token=${accessToken}`);
  assert.equal(pdf.headers.get('content-type'), 'application/pdf');
  assert.equal(pdf.body.subarray(0, 4).toString(), '%PDF');
  assert.notEqual((await order(number)).accessTokenHash, accessToken);
});

test('cash on delivery is processing at once, emails both sides, and the emailed link works', async () => {
  const body = checkout();
  const res = await post('/orders', body);
  assert.equal(res.body.status, 'processing');
  assert.ok(await shop.emailed('order_new_shop'));
  const mail = await shop.emailed('order_received', body.customer.email);
  const token = /order-placed\/[^?]+\?token=([\w-]+)/.exec(mail.text)[1];
  assert.equal((await shop.call('GET', `/orders/${res.body.number}?token=${token}`)).status, 200);
});

test('a wrong or borrowed signature never marks an order paid', async () => {
  const cheap = await placeOnline();
  const dear = await placeOnline({ items: [{ slug: 'beaklet-kyoto', quantity: 3 }] });
  const bad = { ...proof(dear), razorpay_signature: 'a'.repeat(64) };
  assert.equal((await post(`/orders/${dear.number}/verify`, bad)).status, 400);
  const borrowed = { ...proof(cheap), accessToken: dear.accessToken };
  assert.equal((await post(`/orders/${dear.number}/verify`, borrowed)).status, 400);
  assert.equal((await post(`/orders/${dear.number}/verify`, { ...proof(dear), accessToken: 'no' })).status, 404);
  assert.equal((await order(dear.number)).status, 'pending');
});

test('a correct signature pays the order; repeating it and the webhooks changes nothing', async () => {
  const placed = await placeOnline();
  assert.equal(placed.status, 'pending');
  assert.equal(placed.razorpay.amountPaise, placed.totalPaise);
  assert.equal((await post(`/orders/${placed.number}/verify`, proof(placed))).body.status, 'processing');
  const first = await order(placed.number);
  assert.equal((await captured(placed)).status, 200);
  assert.equal((await captured(placed)).status, 200);
  const last = await order(placed.number);
  assert.equal(last.invoiceNumber, first.invoiceNumber);
  assert.equal(last.payment.paidAt.getTime(), first.payment.paidAt.getTime());
  assert.equal(last.notes.length, 0);
  assert.equal(await stockNow(), 99);
});

test('webhook: needs its signature, checks the amount, and works once', async () => {
  const placed = await placeOnline();
  const forged = await shop.webhook('payment.captured', { payment: { entity: { order_id: placed.razorpay.orderId } } }, 'guess');
  assert.equal(forged.status, 400);
  await captured(placed, { amount: 100 });
  await captured(placed, { currency: 'USD' });
  assert.equal((await order(placed.number)).status, 'pending');
  await Promise.all([captured(placed), captured(placed)]);
  const paid = await order(placed.number);
  assert.equal(paid.status, 'processing');
  assert.ok(paid.payment.paidAt);
  assert.equal(await stockNow(), 99);
});

test('a failed payment gives the stock back once; a successful retry takes it again', async () => {
  const placed = await placeOnline();
  const failed = () => shop.webhook('payment.failed', { payment: { entity: { id: 'pay_x', order_id: placed.razorpay.orderId } } });
  await failed();
  await failed();
  assert.equal((await order(placed.number)).status, 'failed');
  assert.equal(await stockNow(), 100);
  assert.ok(await shop.emailed('order_failed_shop'));
  await captured(placed);
  assert.equal((await order(placed.number)).status, 'processing');
  assert.equal(await stockNow(), 99);
});

test('unpaid orders expire; money arriving late is not lost', async () => {
  await expireUnpaidOrders(LATER()); // clear what earlier tests left unpaid
  await setStock(100);
  const early = await placeOnline();
  assert.equal(await expireUnpaidOrders(), 0);
  assert.ok((await expireUnpaidOrders(LATER())) >= 1);
  assert.equal((await order(early.number)).status, 'cancelled');
  assert.equal(await stockNow(), 100);
  await captured(early);
  assert.equal((await order(early.number)).status, 'processing');
  assert.equal(await stockNow(), 99);

  await setStock(1);
  const late = await placeOnline();
  await expireUnpaidOrders(LATER());
  await setStock(0); // sold to someone else meanwhile
  await captured(late);
  const held = await order(late.number);
  assert.equal(held.status, 'on_hold');
  assert.ok(held.payment.paidAt);
  assert.match(held.notes.at(-1).text, /stock/);
  assert.equal(await stockNow(), 0);
});

test('payment proof and webhook together on an expired order count once, coupon included', async () => {
  const placed = await placeOnline({ couponCode: 'BEAKLET10' });
  await expireUnpaidOrders(LATER());
  await setStock(5);
  await Promise.all([post(`/orders/${placed.number}/verify`, proof(placed)), captured(placed)]);
  const paid = await order(placed.number);
  assert.equal(paid.status, 'processing');
  assert.equal(await stockNow(), 4);
  assert.equal(await CouponClaim.countDocuments({ order: paid._id }), 1);
  assert.equal((await Coupon.findOne({ code: 'BEAKLET10' })).usedCount, 1);
});

test('two people cannot buy the last pen', async () => {
  await setStock(1);
  const results = await Promise.all([post('/orders', checkout()), post('/orders', checkout())]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  assert.equal(await stockNow(), 0);
});

test('without payment keys online checkout says so and cash on delivery still works', async () => {
  const { RAZORPAY_KEY_ID } = process.env;
  delete process.env.RAZORPAY_KEY_ID;
  const res = await post('/orders', checkout({ paymentMethod: 'razorpay' }));
  assert.equal(res.status, 503);
  assert.match(res.body.error, /cash on delivery/);
  assert.equal((await post('/orders', checkout())).status, 201);
  assert.equal(await stockNow(), 99);
  process.env.RAZORPAY_KEY_ID = RAZORPAY_KEY_ID;
});

test('pre-order products make a pre_ordered order', async () => {
  await Product.updateOne({ slug: 'beaklet-kyoto' }, { $set: { 'preOrder.enabled': true } });
  const res = await post('/orders', checkout());
  assert.equal(res.body.status, 'pre_ordered');
  await Product.updateOne({ slug: 'beaklet-kyoto' }, { $set: { 'preOrder.enabled': false } });
});

test('a foreign website cannot place orders', async () => {
  const res = await post('/orders', checkout(), { headers: { Origin: 'https://evil.example' } });
  assert.equal(res.status, 403);
});

test('admin moves an order along, with tracking, and only along sensible steps', async () => {
  const { body } = await post('/orders', checkout());
  const patch = (change) => shop.call('PATCH', `/admin/orders/${body.number}`, { body: change, cookie: admin });
  assert.equal((await patch({ status: 'pending' })).status, 400);
  assert.equal((await patch({ status: 'refunded' })).status, 400);
  assert.equal((await patch({ trackingUrl: 'javascript:alert(1)' })).status, 400);
  const done = await patch({ status: 'completed', courier: 'BlueDart', trackingNumber: 'T1' });
  assert.equal(done.body.status, 'completed');
  assert.ok(done.body.payment.paidAt && done.body.shipment.shippedAt);
  assert.equal((await patch({ status: 'cancelled' })).status, 400);
  assert.ok(await shop.emailed('order_completed'));
});

test('admin cancel gives stock back once', async () => {
  const { body } = await post('/orders', checkout());
  assert.equal(await stockNow(), 99);
  const patch = () => shop.call('PATCH', `/admin/orders/${body.number}`, { body: { status: 'cancelled' }, cookie: admin });
  await Promise.all([patch(), patch()]);
  await patch();
  assert.equal(await stockNow(), 100);
});

test('online refunds go through Razorpay, never more than paid, safe if clicked twice', async () => {
  const placed = await placeOnline();
  const refund = (amountPaise) => post(`/admin/orders/${placed.number}/refund`, { amountPaise, reason: 'test' }, { cookie: admin });
  assert.equal((await refund(100)).status, 400); // nothing paid yet
  await captured(placed);
  const calls = () => shop.razorpay.calls.filter((c) => c.method === 'POST' && c.path.endsWith('/refund')).length;
  const before = calls();
  const [a, b] = await Promise.all([refund(1000), refund(1000)]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  assert.equal(calls(), before + 1);
  assert.equal((await refund(placed.totalPaise)).status, 409);
  const rest = await refund(placed.totalPaise - 1000);
  assert.equal(rest.body.status, 'refunded');
  assert.equal(rest.body.refundedPaise, placed.totalPaise);
  // Razorpay then tells us about the refunds we made: no new lines.
  const entry = rest.body.refunds[0];
  await shop.webhook('refund.processed', {
    refund: { entity: { id: entry.providerRefundId, payment_id: `pay_${placed.number}`, amount: entry.amountPaise, notes: { ref: entry._id } } },
  });
  assert.equal((await order(placed.number)).refunds.length, 2);
});

test('a refund made in the Razorpay dashboard is recorded once; COD refunds are by hand', async () => {
  const placed = await placeOnline();
  await captured(placed);
  const event = () =>
    shop.webhook('refund.processed', { refund: { entity: { id: 'rfnd_dash', payment_id: `pay_${placed.number}`, amount: 500 } } });
  await event();
  await event();
  assert.equal((await order(placed.number)).refundedPaise, 500);

  const { body } = await post('/orders', checkout());
  const path = `/admin/orders/${body.number}`;
  await shop.call('PATCH', path, { body: { status: 'completed' }, cookie: admin });
  const calls = shop.razorpay.calls.length;
  const res = await post(`${path}/refund`, { amountPaise: 500, reason: 'x' }, { cookie: admin });
  assert.equal(res.body.refundedPaise, 500);
  assert.equal(shop.razorpay.calls.length, calls);
});
