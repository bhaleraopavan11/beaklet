// Shared by the shop tests: a server on a throw-away database, a pretend Razorpay, and small helpers.
// (Kept outside test/ so the test runner does not treat it as a test file.)
import crypto from 'node:crypto';
import http from 'node:http';
import { createApp } from '../src/app.js';
import { connectDb, disconnectDb } from '../src/db.js';
import { createSession } from '../src/lib/auth.js';
import { CouponClaim } from '../src/models/Coupon.js';
import { EmailLog } from '../src/models/EmailLog.js';
import { User } from '../src/models/User.js';
import { seedProducts } from '../src/seed.js';

export const KEY_SECRET = 'test_key_secret';
export const WEBHOOK_SECRET = 'test_webhook_secret';
export const sign = (text, secret) => crypto.createHmac('sha256', secret).update(text).digest('hex');

export const address = (over = {}) => ({
  firstName: 'Test',
  lastName: 'Person',
  line1: '1 Test Street',
  city: 'Mumbai',
  state: 'Maharashtra',
  pincode: '400001',
  phone: '9876543210',
  country: 'IN',
  ...over,
});

let nextEmail = 0;
export const checkout = (over = {}) => ({
  items: [{ slug: 'beaklet-kyoto', quantity: 1, nib: 'F' }],
  customer: { email: `buyer${(nextEmail += 1)}@example.com` },
  shipping: address(),
  paymentMethod: 'cod',
  ...over,
});

/** Stands in for api.razorpay.com. `calls` records what our server asked for. */
async function fakeRazorpay() {
  const calls = [];
  let n = 0;
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const body = JSON.parse(raw || '{}');
      calls.push({ path: req.url, body });
      n += 1;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ id: req.url.endsWith('/refund') ? `rfnd_${n}` : `order_${n}`, ...body }));
    });
  });
  await new Promise((r) => server.listen(0, r));
  server.unref(); // a failed test must never leave the run hanging
  return { server, calls, url: `http://127.0.0.1:${server.address().port}/v1` };
}

export async function startShop() {
  delete process.env.MONGODB_URI; // never touch a real database from tests
  delete process.env.SMTP_URL;
  process.env.NODE_ENV = 'test';
  process.env.TRUST_PROXY = '1'; // so each test request can pose as another visitor
  await connectDb();
  const razorpay = await fakeRazorpay();
  Object.assign(process.env, {
    RAZORPAY_KEY_ID: 'rzp_test_key',
    RAZORPAY_KEY_SECRET: KEY_SECRET,
    RAZORPAY_WEBHOOK_SECRET: WEBHOOK_SECRET,
    RAZORPAY_API_URL: razorpay.url,
  });
  await Promise.all([CouponClaim.init(), User.init()]);
  await seedProducts({ quiet: true });
  const server = createApp().listen(0);
  server.unref();
  const base = `http://127.0.0.1:${server.address().port}/api`;

  let caller = 0;
  async function call(method, path, { body, cookie, headers = {}, raw } = {}) {
    caller += 1;
    const res = await fetch(base + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        // Each request poses as a different visitor, so the rate limit does not stop the tests.
        'X-Forwarded-For': `10.${(caller >> 16) & 255}.${(caller >> 8) & 255}.${caller & 255}`,
        ...(cookie && { Cookie: cookie }),
        ...headers,
      },
      body: raw ?? (body && JSON.stringify(body)),
    });
    const type = res.headers.get('content-type') || '';
    const data = type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer());
    return { status: res.status, body: data, headers: res.headers };
  }

  /** A signed-in person, returned as their session cookie. */
  async function signIn(email, role = 'customer') {
    const user = (await User.findOne({ email })) || (await User.create({ email, role }));
    let cookie = '';
    await createSession({ cookie: (name, value) => (cookie = `${name}=${value}`) }, user);
    return { user, cookie };
  }

  const webhook = (event, payload, secret = WEBHOOK_SECRET) => {
    const raw = JSON.stringify({ event, payload });
    return call('POST', '/webhooks/razorpay', { raw, headers: { 'x-razorpay-signature': sign(raw, secret) } });
  };

  const stop = async () => {
    await new Promise((r) => setTimeout(r, 300)); // let background emails finish
    server.close();
    razorpay.server.close();
    await disconnectDb();
  };

  /** Emails go out in the background, so wait for the record to appear. */
  async function emailed(name, to) {
    for (let i = 0; i < 100; i += 1) {
      const found = await EmailLog.findOne({ name, ...(to && { to }) });
      if (found) return found;
      await new Promise((r) => setTimeout(r, 30));
    }
    return null;
  }

  return { base, call, signIn, webhook, stop, emailed, razorpay };
}
