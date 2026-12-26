// The unpaid-order timer asks Razorpay before cancelling. Database mocked; Razorpay is a stubbed fetch.
import assert from 'node:assert/strict';
import test, { beforeEach, mock } from 'node:test';
import { expireUnpaidOrders } from '../../../server/src/lib/orderService.js';
import { CouponClaim } from '../../../server/src/models/Coupon.js';
import { Order } from '../../../server/src/models/Order.js';
import { Product } from '../../../server/src/models/Product.js';
import { Setting } from '../../../server/src/models/Setting.js';
import { query } from './inject.mjs';

Object.assign(process.env, { NODE_ENV: 'test', RAZORPAY_KEY_ID: 'rzp_test_qa', RAZORPAY_KEY_SECRET: 's', RAZORPAY_API_URL: 'http://razorpay.test/v1' });

const NOW = Date.now();
const unpaid = (ageHours = 2) => ({
  _id: 'o1',
  number: 'BK-1',
  totalPaise: 100,
  createdAt: new Date(NOW - ageHours * 3600_000),
  payment: { providerOrderId: 'order_A' },
});

let due;
let cancelled;
beforeEach(() => {
  mock.restoreAll();
  due = [unpaid()];
  cancelled = [];
  mock.method(Setting, 'findById', () => query(null));
  mock.method(Order, 'find', (filter) => query(filter.status === 'pending' ? due : []));
  mock.method(Order, 'findOneAndUpdate', (filter) => {
    cancelled.push(filter._id);
    return query(null);
  });
  // the repair sweep that runs after expiry: nothing to repair
  mock.method(Product, 'find', () => query([]));
  mock.method(CouponClaim, 'distinct', () => query([]));
});

const razorpay = (reply) => mock.method(globalThis, 'fetch', reply);
const answer = (data) => async () => new Response(JSON.stringify(data), { status: 200 });

test('[PAY-EXP-01] an order Razorpay says is paid is settled, not cancelled', async () => {
  const seen = [];
  razorpay(async (url) => {
    seen.push(url);
    if (url.endsWith('/orders/order_A/payments')) return new Response(JSON.stringify({ items: [{ id: 'pay_1', status: 'captured' }] }));
    // settlePayment re-reads the payment; a different order id means "leave it for a person"
    return new Response(JSON.stringify({ id: 'pay_1', order_id: 'order_other', status: 'captured' }));
  });
  await expireUnpaidOrders(NOW);
  assert.deepEqual(cancelled, []);
  assert.ok(seen.some((u) => u.endsWith('/payments/pay_1')), 'the payment was checked before settling');
});

test('[PAY-EXP-02] an order with no payment at Razorpay is cancelled', async () => {
  razorpay(answer({ items: [{ id: 'pay_x', status: 'failed' }] }));
  await expireUnpaidOrders(NOW);
  assert.deepEqual(cancelled, ['o1']);
});

test('[PAY-EXP-03] if Razorpay cannot be asked the order waits, but not longer than a day', async (t) => {
  t.mock.method(console, 'error', () => {});
  t.mock.method(console, 'warn', () => {});
  razorpay(async () => {
    throw new Error('network down');
  });
  await expireUnpaidOrders(NOW);
  assert.deepEqual(cancelled, []);
  due = [unpaid(25)];
  await expireUnpaidOrders(NOW);
  assert.deepEqual(cancelled, ['o1']);
});
