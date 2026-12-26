// Payment signatures (server) and the checkout payment flow (client, with a stubbed server and Razorpay window).
// Needs no installed packages and no network.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';

Object.assign(process.env, {
  RAZORPAY_KEY_ID: 'rzp_test_qa',
  RAZORPAY_KEY_SECRET: 'qa_test_secret',
  RAZORPAY_WEBHOOK_SECRET: 'qa_webhook_secret',
});
const { validPaymentSignature, validWebhookSignature } = await import('../../../server/src/lib/razorpay.js');
const { placeOrder } = await import('../../../client/src/components/checkout/payOrder.js');

const sign = (text, secret) => crypto.createHmac('sha256', secret).update(text).digest('hex');

test('[PAY-SIG-01] a correct checkout signature is accepted', () => {
  assert.equal(validPaymentSignature('order_A', 'pay_1', sign('order_A|pay_1', 'qa_test_secret')), true);
});

test('[PAY-SIG-02] forged, swapped, truncated or missing signatures are rejected', () => {
  const good = sign('order_A|pay_1', 'qa_test_secret');
  for (const [orderId, paymentId, signature] of [
    ['order_B', 'pay_1', good],
    ['order_A', 'pay_2', good],
    ['order_A', 'pay_1', sign('order_A|pay_1', 'wrong_secret')],
    ['order_A', 'pay_1', good.slice(0, -2)],
    ['order_A', 'pay_1', ''],
    ['order_A', 'pay_1', undefined],
    ['order_A', 'pay_1', [good]],
  ]) {
    assert.equal(validPaymentSignature(orderId, paymentId, signature), false, `${orderId} ${paymentId}`);
  }
});

test('[PAY-SIG-03] the webhook signature covers the exact raw bytes', () => {
  const raw = Buffer.from('{"event":"payment.captured","payload":{}}');
  const signature = sign(raw, 'qa_webhook_secret');
  assert.equal(validWebhookSignature(raw, signature), true);
  assert.equal(validWebhookSignature(Buffer.from(JSON.stringify(JSON.parse(raw), null, 1)), signature), false);
  assert.equal(validWebhookSignature(raw, sign(raw, 'qa_test_secret')), false, 'checkout secret must not sign webhooks');
});

test('[PAY-SIG-04] nothing is accepted while a secret is not configured', () => {
  const { RAZORPAY_KEY_SECRET: key, RAZORPAY_WEBHOOK_SECRET: hook } = process.env;
  delete process.env.RAZORPAY_KEY_SECRET;
  delete process.env.RAZORPAY_WEBHOOK_SECRET;
  try {
    assert.equal(validPaymentSignature('order_A', 'pay_1', sign('order_A|pay_1', '')), false);
    assert.equal(validWebhookSignature(Buffer.from('x'), sign('x', '')), false);
  } finally {
    Object.assign(process.env, { RAZORPAY_KEY_SECRET: key, RAZORPAY_WEBHOOK_SECRET: hook });
  }
});

// ---- client checkout flow ----

/** A fake browser: session storage, a Razorpay window that pays or is closed, and a recording API. */
function browser({ windowResult = 'paid', createdOrder, orderStatus = 'pending' }) {
  const stored = new Map();
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (k) => (stored.has(k) ? stored.get(k) : null),
      setItem: (k, v) => stored.set(k, String(v)),
      removeItem: (k) => stored.delete(k),
    },
  });
  const opened = [];
  globalThis.window = {
    Razorpay: class {
      constructor(options) {
        this.options = options;
      }
      on() {}
      open() {
        opened.push(this.options.order_id);
        if (windowResult === 'paid') {
          this.options.handler({ razorpay_order_id: this.options.order_id, razorpay_payment_id: 'pay_qa', razorpay_signature: 'sig_qa' });
        } else this.options.modal.ondismiss();
      }
    },
  };
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url, method: options.method || 'GET', body: options.body && JSON.parse(options.body) });
    const reply = (data, status = 200) => new Response(JSON.stringify(data), { status });
    if (url === '/api/orders' && options.method === 'POST') return reply(createdOrder, 201);
    if (url.endsWith('/verify')) return reply({ number: createdOrder.number, status: 'processing' });
    return reply({ number: createdOrder.number, status: orderStatus });
  };
  return { calls, opened };
}

const payload = (paymentMethod) => ({
  items: [{ slug: 'beaklet-kyoto', quantity: 1, nib: 'F' }],
  customer: { email: 'qa@example.com' },
  shipping: { firstName: 'Qa', lastName: 'Tester', phone: '9876543210' },
  paymentMethod,
});
const online = {
  number: 'BK-1001',
  accessToken: 'token_qa',
  totalPaise: 375300,
  status: 'pending',
  razorpay: { keyId: 'rzp_test_qa', orderId: 'order_A', amountPaise: 375300, currency: 'INR' },
};
const posted = (calls, url) => calls.filter((c) => c.method === 'POST' && c.url === url);

test('[PAY-UI-01] a paid window is verified with the order token and Razorpay reply', async () => {
  const { calls } = browser({ createdOrder: online });
  const result = await placeOrder(payload('razorpay'));
  assert.equal(result.done, true);
  assert.equal(result.confirming, false);
  assert.deepEqual(posted(calls, '/api/orders/BK-1001/verify')[0].body, {
    accessToken: 'token_qa',
    razorpay_order_id: 'order_A',
    razorpay_payment_id: 'pay_qa',
    razorpay_signature: 'sig_qa',
  });
});

test('[PAY-UI-02] closing the window keeps one order: trying again does not create a second one', async () => {
  const { calls, opened } = browser({ createdOrder: online, windowResult: 'closed' });
  const first = await placeOrder(payload('razorpay'));
  const second = await placeOrder(payload('razorpay'));
  assert.equal(first.done, false);
  assert.equal(second.done, false);
  assert.equal(posted(calls, '/api/orders').length, 1);
  assert.deepEqual(opened, ['order_A', 'order_A']);
});

test('[PAY-UI-03] cash on delivery places the order without opening a payment window', async () => {
  const { opened } = browser({ createdOrder: { number: 'BK-1002', accessToken: 't', totalPaise: 375300, status: 'processing' } });
  const result = await placeOrder(payload('cod'));
  assert.equal(result.done, true);
  assert.equal(opened.length, 0);
});

test('[PAY-UI-04] an online order with nothing left to pay (100% coupon) is reported as placed', async () => {
  // The server confirms such an order straight away and sends no `razorpay` block (orderService.placeOrder).
  browser({ createdOrder: { number: 'BK-1003', accessToken: 't', totalPaise: 0, status: 'processing' } });
  const result = await placeOrder(payload('razorpay'));
  assert.equal(result.done, true);
});
