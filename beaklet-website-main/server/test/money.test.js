// Ways money could be lost or counted twice: lost replies, retries, stale screens, crashes and abuse.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { render } from '../src/emails/layout.js';
import { templates } from '../src/emails/templates.js';
import { toOrder } from '../src/import/orders.js';
import { ordersCsv } from '../src/lib/csv.js';
import { ensureInvoiceNumber } from '../src/lib/orderService.js';
import { repairOrders } from '../src/lib/repair.js';
import { takeStock } from '../src/lib/stock.js';
import { Coupon, CouponClaim } from '../src/models/Coupon.js';
import { Order } from '../src/models/Order.js';
import { Product } from '../src/models/Product.js';
import { checkout, fakeRazorpay, phone } from '../test-support/money.js';
import { address, KEY_SECRET, sign, startShop } from '../test-support/shop.js';

let shop;
let fake;
let admin;
before(async () => {
  shop = await startShop();
  fake = await fakeRazorpay();
  ({ cookie: admin } = await shop.signIn('boss@example.com', 'admin'));
});
after(async () => shop?.stop());
beforeEach(async () => {
  fake.fail = () => undefined;
  await setStock(100);
});

const kyoto = () => Product.findOne({ slug: 'beaklet-kyoto' });
const setStock = (stock) => Product.updateOne({ slug: 'beaklet-kyoto' }, { $set: { trackStock: true, stock } });
const stockNow = async () => (await kyoto()).stock;
const post = (path, body, options) => shop.call('POST', path, { body, ...options });
const order = (number) => Order.findOne({ number });
const claims = async (number) => CouponClaim.countDocuments({ order: (await order(number))._id });
const HOUR = 60 * 60 * 1000;

async function placeOnline(over) {
  const res = await post('/orders', checkout({ paymentMethod: 'razorpay', ...over }));
  assert.equal(res.status, 201, res.body.error);
  return res.body;
}
const verify = (placed, paymentId = `pay_${placed.number}`) =>
  post(`/orders/${placed.number}/verify`, {
    accessToken: placed.accessToken,
    razorpay_order_id: placed.razorpay.orderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: sign(`${placed.razorpay.orderId}|${paymentId}`, KEY_SECRET),
  });
async function paidOnline(over) {
  const placed = await placeOnline(over);
  assert.equal((await verify(placed)).body.status, 'processing');
  return placed;
}
const refund = (number, amountPaise) => post(`/admin/orders/${number}/refund`, { amountPaise, reason: 't' }, { cookie: admin });
const check = (number, refundId) => post(`/admin/orders/${number}/refunds/${refundId}/check`, {}, { cookie: admin });
const refundCalls = () => fake.calls.filter((c) => c.method === 'POST' && c.path.endsWith('/refund'));
const previous = (placed) => ({ number: placed.number, token: placed.accessToken });

test('1. a refund whose reply is lost stays reserved, cannot be repeated, and can be checked', async () => {
  const placed = await paidOnline();
  fake.fail = (path) => (path.endsWith('/refund') ? 'lose' : undefined);
  const before = refundCalls().length;
  assert.equal((await refund(placed.number, 1000)).status, 502);
  assert.equal((await refund(placed.number, 1000)).status, 409);
  assert.equal(refundCalls().length, before + 1);
  let saved = await order(placed.number);
  assert.equal(saved.refundedPaise, 1000);
  assert.equal(saved.refunds[0].unconfirmed, true);
  assert.equal(refundCalls().at(-1).body.notes.ref, String(saved.refunds[0]._id));
  assert.equal(refundCalls().at(-1).headers['x-refund-idempotency'], String(saved.refunds[0]._id));

  fake.fail = () => undefined;
  assert.equal((await check(placed.number, saved.refunds[0]._id)).status, 200);
  saved = await order(placed.number);
  assert.equal(saved.refunds.length, 1);
  assert.equal(saved.refunds[0].unconfirmed, undefined);
  assert.ok(saved.refunds[0].providerRefundId);
});

test('1. the webhook confirms a lost refund instead of adding a second line; a refusal rolls back', async () => {
  const placed = await paidOnline();
  fake.fail = (path) => (path.endsWith('/refund') ? { status: 500 } : undefined);
  await refund(placed.number, 700);
  const entry = (await order(placed.number)).refunds[0];
  await shop.webhook('refund.processed', {
    refund: { entity: { id: 'rfnd_late', payment_id: `pay_${placed.number}`, amount: 700, notes: { ref: String(entry._id) } } },
  });
  let saved = await order(placed.number);
  assert.deepEqual([saved.refunds.length, saved.refundedPaise, saved.refunds[0].providerRefundId], [1, 700, 'rfnd_late']);

  // never reached Razorpay: after a few minutes the check releases the reservation
  fake.fail = (path) => (path.endsWith('/refund') ? 'drop' : undefined);
  await refund(placed.number, 300);
  const second = (await order(placed.number)).refunds[1];
  fake.fail = () => undefined;
  assert.equal((await check(placed.number, second._id)).status, 409); // too soon to be sure
  await Order.updateOne({ number: placed.number, 'refunds._id': second._id }, { $set: { 'refunds.$.at': new Date(Date.now() - HOUR) } });
  assert.equal((await check(placed.number, second._id)).status, 200);
  assert.equal((await order(placed.number)).refundedPaise, 700);

  fake.fail = (path) => (path.endsWith('/refund') ? { status: 400 } : undefined);
  assert.equal((await refund(placed.number, 200)).status, 502);
  saved = await order(placed.number);
  assert.deepEqual([saved.refunds.length, saved.refundedPaise], [1, 700]);
});

test('2. a new order releases your own unpaid one: coupon and last pen come back', async () => {
  const { cookie } = await shop.signIn('switch@example.com');
  const who = { email: 'switch@example.com' };
  await setStock(1);
  const first = await placeOnline({ customer: who, couponCode: 'BEAKLET10' });
  const extra = { items: [{ slug: 'beaklet-kyoto', quantity: 1 }], couponCode: 'BEAKLET10' };
  const blind = await post('/orders/quote', extra, { cookie });
  assert.equal(blind.status, 409); // without saying which order is yours, the last pen is taken
  const quote = await post('/orders/quote', { ...extra, previous: previous(first) }, { cookie });
  assert.equal(quote.body.coupon?.code, 'BEAKLET10', quote.body.couponError);
  const stranger = { number: first.number, token: 'guess' };
  assert.equal((await post('/orders', checkout({ customer: who, previous: stranger }))).status, 409);

  const second = await post('/orders', checkout({ customer: who, couponCode: 'BEAKLET10', previous: previous(first) }));
  assert.equal(second.status, 201, second.body.error);
  assert.equal((await order(first.number)).status, 'cancelled');
  assert.equal(await stockNow(), 0);
  assert.equal(await claims(second.body.number), 1);
  // money for the replaced order turning up later must not send a second parcel by itself
  await verify(first);
  assert.equal((await order(first.number)).status, 'on_hold');
});

test('2. an order that is paid, being paid or cannot be checked is never cancelled', async () => {
  const placed = await placeOnline();
  const retry = () => post('/orders', checkout({ previous: previous(placed) }));
  const rzp = placed.razorpay.orderId;

  fake.fail = () => ({ status: 500 });
  assert.equal((await retry()).status, 409);
  fake.fail = () => undefined;
  fake.orderPayments[rzp] = [{ id: 'pay_wait', status: 'created', order_id: rzp }];
  assert.equal((await retry()).status, 409);
  assert.equal((await order(placed.number)).status, 'pending');

  fake.orderPayments[rzp] = [{ id: `pay_${placed.number}`, status: 'captured' }];
  const paid = await retry();
  assert.equal(paid.status, 409);
  assert.equal(paid.body.fields.previousOrder, placed.number);
  assert.equal((await order(placed.number)).status, 'processing');
});

test('2. a coupon that stopped working is refused, never silently charged at full price', async () => {
  const email = 'dead@example.com';
  await post('/orders', checkout({ customer: { email }, couponCode: 'BEAKLET10' }));
  const res = await post('/orders', checkout({ customer: { email }, couponCode: 'BEAKLET10' }));
  assert.equal(res.status, 400);
  assert.ok(res.body.fields.couponCode);
});

test('3. saving a product never puts sold stock back', async () => {
  await setStock(5);
  const product = await kyoto();
  await post('/orders', checkout());
  const put = (body) => shop.call('PUT', `/admin/products/${product._id}`, { body, cookie: admin });
  assert.equal((await put({ tagline: 'x' })).status, 200);
  assert.equal((await put({ stock: 5 })).status, 400);
  const stale = await put({ stock: 8, stockWas: 5 });
  assert.equal(stale.status, 409);
  assert.match(stale.body.error, /4/);
  assert.equal(await stockNow(), 4);
  assert.equal((await put({ stock: 8, stockWas: 4 })).body.stock, 8);
});

test('4. invoice numbers have no gaps or duplicates, even when asked twice at once', async () => {
  const placed = [];
  for (let i = 0; i < 4; i += 1) placed.push(await placeOnline());
  const docs = await Order.find({ number: { $in: placed.map((p) => p.number) } });
  await Order.updateMany({ _id: { $in: docs.map((d) => d._id) } }, { $set: { status: 'processing', 'payment.paidAt': new Date() } });
  const done = await Promise.all([...docs, ...docs].map((d) => ensureInvoiceNumber(d)));
  assert.equal(new Set(done.map((d) => d.invoiceNumber)).size, 4);
  const all = (await Order.find({ invoiceSeq: { $type: 'number' } })).map((o) => o.invoiceSeq).sort((a, b) => a - b);
  assert.deepEqual(all, all.map((_, i) => i + 1));
});

test('5. an authorised payment is captured for the exact total; if that fails the order waits', async () => {
  const placed = await placeOnline();
  const id = `pay_auth_${placed.number}`;
  fake.payments[id] = { id, status: 'authorized', amount: placed.totalPaise, currency: 'INR', order_id: placed.razorpay.orderId };
  fake.fail = (path) => (path.endsWith('/capture') ? { status: 500 } : undefined);
  assert.equal((await verify(placed, id)).body.status, 'pending');
  assert.equal((await order(placed.number)).payment.paidAt, undefined);

  fake.fail = () => undefined;
  await shop.webhook('payment.authorized', { payment: { entity: { id, order_id: placed.razorpay.orderId } } });
  assert.equal((await order(placed.number)).status, 'processing');
  const captures = fake.calls.filter((c) => c.path === `/payments/${id}/capture`);
  assert.deepEqual(captures.at(-1).body, { amount: placed.totalPaise, currency: 'INR' });

  const other = await placeOnline();
  const wrong = `pay_low_${other.number}`;
  fake.payments[wrong] = { id: wrong, status: 'captured', amount: 100, currency: 'INR', order_id: other.razorpay.orderId };
  assert.equal((await verify(other, wrong)).body.status, 'pending');
});

test('6. a refund that fails afterwards is undone, and the shop is told', async () => {
  const placed = await paidOnline({ couponCode: 'BEAKLET10' });
  const full = await refund(placed.number, placed.totalPaise);
  assert.equal(full.body.status, 'refunded');
  assert.equal(await stockNow(), 100);
  const { providerRefundId: id, amountPaise: amount } = full.body.refunds[0];
  const entity = { id, payment_id: `pay_${placed.number}`, amount };
  await shop.webhook('refund.failed', { refund: { entity } });
  await shop.webhook('refund.failed', { refund: { entity } });
  await shop.webhook('refund.processed', { refund: { entity } }); // late and out of order: ignored
  const saved = await order(placed.number);
  assert.deepEqual([saved.status, saved.refundedPaise, saved.refunds.length], ['processing', 0, 0]);
  assert.equal(await stockNow(), 99);
  assert.ok(saved.notes.some((n) => /failed/.test(n.text)));
  assert.ok(await shop.emailed('order_failed_shop'));
});

test('7. the sweep repairs what a crash left behind, once', async () => {
  const product = await kyoto();
  const ghost = new Order()._id; // an order that was never saved
  await takeStock([{ product: product._id, quantity: 2 }], ghost);
  const coupon = await Coupon.findOne({ code: 'BEAKLET10' });
  await CouponClaim.create({ key: 'BEAKLET10|email:ghost@example.com|0', order: ghost, coupon: coupon._id });
  const paid = await placeOnline();
  await Order.updateOne({ number: paid.number }, { $set: { status: 'processing', 'payment.paidAt': new Date() } });
  const live = await placeOnline();

  await repairOrders(); // too fresh to touch
  assert.equal(await stockNow(), 96);
  await repairOrders(Date.now() + HOUR);
  await repairOrders(Date.now() + HOUR);
  assert.equal(await stockNow(), 98);
  assert.equal(await CouponClaim.countDocuments({ order: ghost }), 0);
  const fixed = await order(paid.number);
  assert.ok(fixed.invoiceNumber && fixed.announcedAt);
  assert.ok(await shop.emailed('order_received', fixed.customer.email));
  assert.equal((await order(live.number)).status, 'pending');
});

test('8. a full refund before shipping frees the coupon even when stock is not counted', async () => {
  await Product.updateOne({ slug: 'beaklet-kyoto' }, { $set: { trackStock: false } });
  const placed = await paidOnline({ couponCode: 'BEAKLET10' });
  await refund(placed.number, placed.totalPaise);
  assert.equal(await claims(placed.number), 0);
});

test('9. the export shows Indian dates and times', () => {
  const csv = ordersCsv([{ number: 'BK-1', createdAt: new Date('2026-03-31T20:00:00Z'), lines: [] }]);
  assert.match(csv, /BK-1,2026-04-01 01:30:00/);
});

test('10. only Razorpay pay_ ids count as online payments on imported orders', () => {
  const woo = (payment_method, transaction_id) =>
    toOrder(
      {
        id: 1,
        status: 'completed',
        billing: { first_name: 'A', last_name: 'B', email: 'a@example.com', address_1: '1', city: 'Pune', state: 'MH', postcode: '411001' },
        line_items: [{ name: 'Pen', quantity: 1, subtotal: '1', subtotal_tax: '0' }],
        total: '1',
        payment_method,
        transaction_id,
      },
      { findProduct: () => undefined, userIds: new Map() }
    ).order;
  assert.equal(woo('razorpay', 'pay_abc').payment.providerPaymentId, 'pay_abc');
  for (const [method, id] of [['bacs', 'UTR123'], ['razorpay', 'order_abc'], ['ppcp', 'pay_like']]) {
    assert.equal(woo(method, id).payment.providerPaymentId, undefined, method);
  }
  assert.match(woo('bacs', 'UTR123').notes[0].text, /UTR123/);
});

test('A. cash on delivery: at most 20 items, and 3 open orders per email or phone in a day', async () => {
  const many = await post('/orders', checkout({ items: [{ slug: 'beaklet-kyoto', quantity: 21 }] }));
  assert.equal(many.status, 400);
  assert.match(many.body.error, /online/);
  await placeOnline({ items: [{ slug: 'beaklet-kyoto', quantity: 21 }] });
  await setStock(100);

  const email = 'cod@example.com';
  for (let i = 0; i < 3; i += 1) assert.equal((await post('/orders', checkout({ customer: { email } }))).status, 201);
  assert.equal((await post('/orders', checkout({ customer: { email } }))).status, 429);

  const number = phone();
  const same = (over) => post('/orders', checkout({ shipping: address({ phone: over }) }));
  for (const written of [number, `+91 ${number}`, `0${number}`]) assert.equal((await same(written)).status, 201);
  assert.equal((await same(`+91-${number}`)).status, 429);

  // many at the same moment still cannot get past the limit
  const burst = { email: 'burst@example.com' };
  const stock = await stockNow();
  const results = await Promise.all(Array.from({ length: 8 }, () => post('/orders', checkout({ customer: burst }))));
  const accepted = results.filter((r) => r.status === 201).length;
  assert.ok(accepted <= 3, `${accepted} accepted`);
  assert.equal(await Order.countDocuments({ 'customer.email': burst.email }), accepted);
  assert.equal(await stockNow(), stock - accepted);
});

test('B. the quote never says whether a typed email has used a coupon', async () => {
  const email = 'private@example.com';
  await post('/orders', checkout({ customer: { email }, couponCode: 'BEAKLET10' }));
  const quote = await post('/orders/quote', { items: [{ slug: 'beaklet-kyoto', quantity: 1 }], couponCode: 'BEAKLET10', email });
  assert.equal(quote.body.couponError, undefined);
  assert.equal(quote.body.coupon.code, 'BEAKLET10');
  const { cookie } = await shop.signIn(email);
  const own = await post('/orders/quote', { items: [{ slug: 'beaklet-kyoto', quantity: 1 }], couponCode: 'BEAKLET10' }, { cookie });
  assert.ok(own.body.couponError);
});

test('C. links are refused in names and addresses, and left out of notes mailed to customers', async () => {
  for (const [field, value] of [['firstName', 'http://bad.example'], ['lastName', 'see www.bad.example'], ['line1', 'ftp://x'], ['line2', 'HTTPS://x'], ['city', 'www.bad.example']]) {
    const res = await post('/orders', checkout({ shipping: address({ phone: phone(), [field]: value }) }));
    assert.equal(res.status, 400, field);
    assert.match(res.body.fields[field], /link/i);
  }
  const data = {
    order: {
      number: 'BK-1',
      customer: { email: 'a@example.com' },
      lines: [{ name: 'Pen', quantity: 1, unitPricePaise: 1, giftWrap: true, giftNote: 'go to www.bad.example now' }],
      note: 'pay at https://bad.example/x please',
    },
  };
  const ctx = { store: { storeName: 'Beaklet', storeEmail: 's@x.in' }, baseUrl: 'https://x.in' };
  const text = (name) => render({ ...templates[name]({ data, ctx }), footer: '', baseUrl: ctx.baseUrl }).text;
  assert.doesNotMatch(text('order_received'), /bad\.example/);
  assert.match(text('order_received'), /please/);
  assert.match(text('order_new_shop'), /https:\/\/bad\.example\/x/);
});

test('2. a changed address replaces the old order, with the token or as its owner, never as an admin', async () => {
  const { cookie } = await shop.signIn('owner2@example.com');
  const who = { email: 'owner2@example.com' };
  await setStock(1);
  const place = (line1, previous, options) =>
    post('/orders', checkout({ customer: who, paymentMethod: 'razorpay', previous, shipping: address({ phone: phone(), line1 }) }), options);

  const first = (await place('1 Old Road', undefined, { cookie })).body;
  assert.equal((await place('2 New Road', { number: first.number })).status, 409); // no proof
  assert.equal((await place('2 New Road', { number: first.number }, { cookie: admin })).status, 409);
  const second = await place('2 New Road', { number: first.number }, { cookie }); // signed-in owner
  assert.equal(second.status, 201, second.body.error);
  const third = await place('3 Newer Road', previous(second.body));
  assert.equal(third.status, 201, third.body.error);
  assert.equal((await order(second.body.number)).status, 'cancelled');
  assert.equal(await stockNow(), 0);
});
