// Coupons: the discount itself, and "once per customer" even when two orders race.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { expireUnpaidOrders } from '../src/lib/orderService.js';
import { Coupon } from '../src/models/Coupon.js';
import { startShop } from '../test-support/shop.js';
import { checkout } from '../test-support/money.js';

let shop;
before(async () => (shop = await startShop()));
after(async () => shop?.stop());

const post = (path, body, options) => shop.call('POST', path, { body, ...options });
const items = [{ slug: 'beaklet-kyoto', quantity: 1, giftWrap: true }];
const withCode = (couponCode, email, over) =>
  checkout({ couponCode, items, ...(email && { customer: { email } }), ...over });
const used = async (code) => (await Coupon.findOne({ code })).usedCount;

test('discount comes off the pen, not the gift wrap, in whole paise', async () => {
  const { body } = await post('/orders/quote', { items, couponCode: 'doul15' });
  assert.equal(body.discountPaise, 56295);
  assert.equal(body.totalPaise, 375300 - 56295 + 10000);
  assert.deepEqual(body.coupon, { code: 'DOUL15', percent: 15 });
});

test('unknown, switched off and expired codes are explained in the quote and refused at checkout', async () => {
  await Coupon.create({ code: 'OLD5', percent: 5, expiresAt: new Date(Date.now() - 1000) });
  for (const code of ['NOPE', 'DOUL10', 'OLD5']) {
    const quote = await post('/orders/quote', { items, couponCode: code });
    assert.equal(quote.status, 200);
    assert.ok(quote.body.couponError, code);
    assert.equal(quote.body.discountPaise, 0);
    const order = await post('/orders', withCode(code));
    assert.equal(order.status, 400);
    assert.ok(order.body.fields.couponCode);
  }
});

test('once per billing email, and the DOUL codes share that one use', async () => {
  const email = 'once@example.com';
  assert.equal((await post('/orders', withCode('DOUL15', email))).status, 201);
  assert.equal((await post('/orders', withCode('DOUL15', 'ONCE@example.com'))).status, 400);
  await Coupon.updateOne({ code: 'DOUL10' }, { $set: { active: true } });
  assert.equal((await post('/orders', withCode('DOUL10', email))).status, 400);
  assert.equal((await post('/orders', withCode('BEAKLET10', email))).status, 201);
});

test('once per account, even with another billing email', async () => {
  const { cookie } = await shop.signIn('member@example.com');
  assert.equal((await post('/orders', withCode('BEAKLET10', 'first@example.com'), { cookie })).status, 201);
  assert.equal((await post('/orders', withCode('BEAKLET10', 'second@example.com'), { cookie })).status, 400);
  // and signing out does not help with the account's own address
  assert.equal((await post('/orders', withCode('BEAKLET10', 'member@example.com'))).status, 400);
});

test('two orders at the same moment: only one gets the coupon', async () => {
  const before = await used('BEAKLET10');
  const email = 'race@example.com';
  const results = await Promise.all([1, 2, 3].map(() => post('/orders', withCode('BEAKLET10', email))));
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 400, 400]);
  assert.equal(await used('BEAKLET10'), before + 1);
});

test('an unpaid order that expires, or a failed payment, frees the coupon', async () => {
  const email = 'again@example.com';
  const online = withCode('BEAKLET10', email, { paymentMethod: 'razorpay' });
  const first = await post('/orders', online);
  assert.equal(first.status, 201);
  await shop.webhook('payment.failed', { payment: { entity: { order_id: first.body.razorpay.orderId } } });
  assert.equal((await post('/orders', online)).status, 201);
  await expireUnpaidOrders(Date.now() + 61 * 60 * 1000);
  assert.equal((await post('/orders', online)).status, 201);
});

test('createAccount emails an invitation without signing anyone in', async () => {
  const email = 'newbie@example.com';
  const res = await post('/orders', checkout({ customer: { email }, createAccount: true }));
  assert.equal(res.status, 201);
  assert.equal(res.headers.get('set-cookie'), null);
  assert.ok(await shop.emailed('account_new', email));
});
