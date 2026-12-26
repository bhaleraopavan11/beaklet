// The whole shop inside this process, usable by a real browser without any network: every request the page makes
// is intercepted by Playwright and handed to the Express app, running as in production, with an emulated
// database (see emulated-mongo.mjs) and a pretend Razorpay. Third-party requests are blocked; Razorpay's
// checkout script is replaced by a stand-in window with Pay / Fail / Close buttons.
import './register.mjs';
import { createHmac, randomBytes } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { dispatch } from './in-process-http.mjs';

export const ORIGIN = 'https://beaklet.test';
const SECRET = 'harness_key_secret';

// Runs in the page instead of https://checkout.razorpay.com/v1/checkout.js. Styles are set from script (CSP).
const RAZORPAY_STAND_IN = `
window.Razorpay = class {
  constructor(options) { this.options = options; this.handlers = {}; }
  on(name, handler) { this.handlers[name] = handler; }
  open() {
    const shade = document.createElement('div');
    shade.id = 'rzp-stand-in';
    Object.assign(shade.style, { position: 'fixed', inset: '0', zIndex: '2147483647', background: 'rgba(0,0,0,.6)', display: 'grid', placeItems: 'center' });
    const box = document.createElement('div');
    Object.assign(box.style, { background: '#fff', color: '#000', padding: '24px', maxWidth: '90vw', font: '16px sans-serif' });
    box.append(Object.assign(document.createElement('p'), { textContent: 'Test payment window (stand-in, not Razorpay): Rs. ' + this.options.amount / 100 }));
    const button = (label, action) => box.append(Object.assign(document.createElement('button'), { textContent: label, type: 'button', onclick: action }), ' ');
    button('Pay now', async () => {
      const paid = await window.bkRazorpayPay(this.options.order_id);
      shade.remove();
      this.options.handler(paid);
    });
    button('Fail payment', () => this.handlers['payment.failed']?.({ error: { description: 'Payment failed (test).' } }));
    button('Close window', () => { shade.remove(); this.options.modal?.ondismiss?.(); });
    shade.append(box);
    document.body.append(shade);
  }
};`;

export async function startShop({ env = {} } = {}) {
  Object.assign(process.env, {
    NODE_ENV: 'production',
    PUBLIC_URL: ORIGIN,
    MONGODB_URI: 'mongodb://emulated/beaklet',
    MFA_SECRET_KEY: randomBytes(32).toString('base64url'),
    RAZORPAY_KEY_ID: 'rzp_test_harness',
    RAZORPAY_KEY_SECRET: SECRET,
    RAZORPAY_WEBHOOK_SECRET: 'harness_webhook_secret',
    UPLOAD_DIR: mkdtempSync(path.join(tmpdir(), 'beaklet-uploads-')),
    TRUST_PROXY: '1',
    ...env,
  });
  delete process.env.SMTP_URL;
  const { connectDb, disconnectDb } = await import('../../../server/src/db.js');
  const { seedProducts } = await import('../../../server/src/seed.js');
  const { createApp } = await import('../../../server/src/app.js');
  const { hashPassword } = await import('../../../server/src/lib/password.js');
  const { devAccounts } = await import('../../../server/src/data/devAccounts.js');
  const { User } = await import('../../../server/src/models/User.js');
  const { EmailLog } = await import('../../../server/src/models/EmailLog.js');
  const { fakeRazorpay } = await import('../../../server/test-support/money.js');

  const razorpay = await fakeRazorpay(); // sets RAZORPAY_API_URL
  await connectDb();
  await seedProducts({ quiet: true });
  for (const { password, ...account } of devAccounts) {
    await User.create({ ...account, passwordHash: await hashPassword(password), emailVerified: true });
  }
  const app = createApp();

  /** What the pretend Razorpay window does on "Pay now": record a captured payment and sign it. */
  const pay = (orderId) => {
    const paymentId = `pay_${randomBytes(7).toString('hex')}`;
    const { amount } = razorpay.orders[orderId];
    razorpay.payments[paymentId] = { id: paymentId, status: 'captured', amount, currency: 'INR', order_id: orderId };
    const signature = createHmac('sha256', SECRET).update(`${orderId}|${paymentId}`).digest('hex');
    return { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature };
  };

  async function request(options) {
    return dispatch((req, res) => app(req, res), options);
  }

  /** Send every request of a browser context to this shop. */
  async function attach(context, { ip = '198.51.100.7' } = {}) {
    await context.exposeFunction('bkRazorpayPay', pay);
    await context.route('**/*', async (route) => {
      const browserRequest = route.request();
      const url = new URL(browserRequest.url());
      if (url.origin !== ORIGIN) {
        if (url.href.startsWith('https://checkout.razorpay.com/')) return route.fulfill({ contentType: 'application/javascript', body: RAZORPAY_STAND_IN });
        return route.abort();
      }
      const headers = Object.fromEntries(Object.entries(await browserRequest.allHeaders()).filter(([name]) => !name.startsWith(':')));
      Object.assign(headers, { host: url.host, 'x-forwarded-for': ip });
      const answer = await request({ method: browserRequest.method(), url: url.pathname + url.search, headers, body: browserRequest.postDataBuffer() ?? undefined });
      const joined = {};
      for (const [name, value] of answer.headers) joined[name] = name in joined ? `${joined[name]}\n${value}` : value;
      await route.fulfill({ status: answer.status, headers: joined, body: answer.body });
    });
  }

  return {
    origin: ORIGIN,
    app,
    razorpay,
    accounts: Object.fromEntries(devAccounts.map((a) => [a.role, a])),
    attach,
    request,
    emails: (filter = {}) => EmailLog.find(filter).sort({ createdAt: 1 }).lean(),
    stop: disconnectDb,
  };
}
