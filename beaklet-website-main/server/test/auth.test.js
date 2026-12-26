// Accounts and sessions: register, set-password link, log in, reset, account changes, guards.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { connectDb, disconnectDb } from '../src/db.js';
import { createPasswordLink, createSession, hashToken } from '../src/lib/auth.js';
import { hideSecrets } from '../src/lib/security.js';
import { hashPassword, verifyPassword } from '../src/lib/password.js';
import { EmailLog } from '../src/models/EmailLog.js';
import { LoginLink, Session } from '../src/models/Session.js';
import { User } from '../src/models/User.js';

let server;
let base;

before(async () => {
  delete process.env.MONGODB_URI; // never touch a real database from tests
  delete process.env.SMTP_URL;
  process.env.NODE_ENV = 'test';
  process.env.TRUST_PROXY = '1';
  await connectDb();
  await User.init();
  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  server.close();
  await disconnectDb();
});

async function call(method, path, { body, cookie, headers = {} } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { ...(body && { 'Content-Type': 'application/json' }), ...(cookie && { Cookie: cookie }), ...headers },
    body: body && JSON.stringify(body),
  });
  const set = res.headers.get('set-cookie');
  return { status: res.status, body: await res.json().catch(() => ({})), cookie: set?.split(';')[0], setCookie: set };
}
const post = (path, body, cookie, headers) => call('POST', path, { body, cookie, headers });

/** Emails go out in the background, so wait for the record to appear. */
async function emailTo(to, name, count = 1) {
  for (let i = 0; i < 100; i += 1) {
    const all = await EmailLog.find({ to, name }).sort({ createdAt: -1 });
    if (all.length >= count) return all[0];
    await new Promise((r) => setTimeout(r, 30));
  }
  throw new Error(`no ${name} email for ${to}`);
}
const tokenIn = (mail) => /token=([\w-]+)/.exec(mail.text)[1];

const makeUser = async (email, password = 'correct horse', role = 'customer') =>
  User.create({ email, passwordHash: await hashPassword(password), role, emailVerified: true });
const login = async (email, password = 'correct horse') => (await post('/auth/login', { email, password })).cookie;

test('passwords are salted and checked', async () => {
  const [a, b] = await Promise.all([hashPassword('same password'), hashPassword('same password')]);
  assert.notEqual(a, b);
  assert.ok(await verifyPassword('same password', a));
  assert.equal(await verifyPassword('other password', a), false);
  assert.equal(await verifyPassword('anything', undefined), false);
});

test('register emails a set-password link that works once', async () => {
  const email = 'new@example.com';
  // Ordered as a guest before having an account: shown only after the address is proven.
  await mongoose.connection.collection('orders').insertOne({ number: 'GUEST', user: null, customer: { email }, lines: [] });
  const first = await post('/auth/register', { email });
  assert.deepEqual(first.body, { ok: true });
  const token = tokenIn(await emailTo(email, 'account_new'));
  const stored = await LoginLink.findOne({ tokenHash: hashToken(token) });
  assert.ok(stored, 'only the hash is stored');
  assert.ok(stored.expiresAt - Date.now() > 47 * 3600 * 1000);

  const short = await post('/auth/reset', { token, password: 'short' });
  assert.equal(short.status, 400);
  assert.ok(short.body.fields.password);

  const done = await post('/auth/reset', { token, password: 'a long password' });
  assert.equal(done.status, 200);
  assert.equal(done.body.user.email, email);
  assert.match(done.setCookie, /bk_session=.+HttpOnly.+SameSite=Lax/i);
  assert.equal((await call('GET', '/auth/me', { cookie: done.cookie })).body.user.email, email);

  assert.equal((await post('/auth/reset', { token, password: 'another password' })).status, 400, 'link reused');
  const mine = await call('GET', '/account/orders', { cookie: done.cookie });
  assert.deepEqual(mine.body.items.map((o) => o.number), ['GUEST']);

  // Registering again gives the same answer and sends a reset link instead.
  const again = await post('/auth/register', { email });
  assert.deepEqual(again.body, first.body);
  await emailTo(email, 'password_reset');
  assert.equal(await User.countDocuments({ email }), 1);
});

test('log in: wrong password, unknown email and operator injection are all refused', async () => {
  await makeUser('login@example.com');
  const wrong = await post('/auth/login', { email: 'login@example.com', password: 'wrong password' });
  const unknown = await post('/auth/login', { email: 'nobody@example.com', password: 'wrong password' });
  assert.equal(wrong.status, 401);
  assert.deepEqual(wrong.body, unknown.body);
  for (const body of [
    { email: { $gt: '' }, password: { $gt: '' } },
    { email: { $ne: null }, password: 'correct horse' },
    { email: 'login@example.com', password: { $gt: '' } },
  ]) {
    const res = await post('/auth/login', body);
    assert.equal(res.status, 401);
    assert.equal(res.cookie, undefined);
  }
  const ok = await post('/auth/login', { email: 'LOGIN@example.com', password: 'correct horse', remember: true });
  assert.equal(ok.status, 200);
  assert.match(ok.setCookie, /Max-Age=2592000/);
  assert.equal(ok.body.user.passwordHash, undefined);

  await post('/auth/logout', {}, ok.cookie);
  assert.equal((await call('GET', '/auth/me', { cookie: ok.cookie })).body.user, null);
});

test('forgot password: same answer for anyone, expired links fail, reset ends other sessions', async () => {
  const email = 'forgot@example.com';
  const user = await makeUser(email);
  const old = await login(email);
  const known = await post('/auth/forgot', { email });
  const unknown = await post('/auth/forgot', { email: 'ghost@example.com' });
  assert.deepEqual(known.body, unknown.body);
  assert.equal(known.status, 200);
  const token = tokenIn(await emailTo(email, 'password_reset'));
  assert.equal(await EmailLog.countDocuments({ to: 'ghost@example.com' }), 0);

  await LoginLink.updateOne({ user: user._id }, { expiresAt: new Date(Date.now() - 1000) });
  assert.equal((await post('/auth/reset', { token, password: 'brand new password' })).status, 400);

  await post('/auth/forgot', { email });
  const fresh = tokenIn(await emailTo(email, 'password_reset', 2));
  assert.equal((await post('/auth/reset', { token: fresh, password: 'brand new password' })).status, 200);
  assert.equal((await call('GET', '/auth/me', { cookie: old })).body.user, null);
  assert.equal((await post('/auth/login', { email, password: 'correct horse' })).status, 401);
});

test('account details: changes need the current password and sign out other devices', async () => {
  await makeUser('details@example.com');
  await makeUser('taken@example.com');
  const here = await login('details@example.com');
  const elsewhere = await login('details@example.com');
  const put = (body) => call('PUT', '/account/details', { body, cookie: here });
  const base_ = { firstName: 'Asha', lastName: 'Rao', email: 'details@example.com' };

  assert.equal((await put(base_)).body.user.firstName, 'Asha');
  assert.equal((await put({ ...base_, newPassword: 'next password' })).status, 400);
  assert.equal((await put({ ...base_, email: 'moved@example.com', currentPassword: 'nope nope' })).status, 400);
  assert.equal((await put({ ...base_, email: 'taken@example.com', currentPassword: 'correct horse' })).status, 400);
  assert.equal((await put({ ...base_, newPassword: 'next password', currentPassword: 'correct horse' })).status, 200);
  assert.ok((await call('GET', '/auth/me', { cookie: here })).body.user, 'this device stays signed in');
  assert.equal((await call('GET', '/auth/me', { cookie: elsewhere })).body.user, null);
  assert.ok(await login('details@example.com', 'next password'));
});

test('addresses are checked and saved; orders list shows only your own', async () => {
  assert.equal((await call('GET', '/account/orders')).status, 401);
  const user = await makeUser('addr@example.com');
  const cookie = await login('addr@example.com');
  const bad = await call('PUT', '/account/addresses', { cookie, body: { shipping: { firstName: 'A', pincode: '12' } } });
  assert.equal(bad.status, 400);
  assert.ok(bad.body.fields['shipping.pincode']);
  const shipping = { firstName: 'A', lastName: 'B', line1: '1 Street', city: 'Pune', state: 'Maharashtra', pincode: '411001', phone: '9876543210' };
  const saved = await call('PUT', '/account/addresses', { cookie, body: { shipping } });
  assert.equal(saved.body.shipping.city, 'Pune');
  assert.equal(saved.body.billing, null);

  await mongoose.connection.collection('orders').insertMany([
    { number: 'MINE', user: user._id, accessTokenHash: 'secret', lines: [], createdAt: new Date() },
    { number: 'THEIRS', user: new mongoose.Types.ObjectId(), lines: [], createdAt: new Date() },
  ]);
  const orders = await call('GET', '/account/orders', { cookie });
  assert.deepEqual(orders.body.items.map((o) => o.number), ['MINE']);
  assert.equal(orders.body.items[0].accessTokenHash, undefined);
});

test('admin routes: visitors and customers are refused, admins get in', async () => {
  await makeUser('plain@example.com');
  await makeUser('boss@example.com', 'correct horse', 'admin');
  const paths = ['/admin/customers', '/admin/reviews', '/admin/messages', '/admin/subscribers', '/admin/carts'];
  const customer = await login('plain@example.com');
  const admin = await login('boss@example.com');
  for (const path of paths) {
    assert.equal((await call('GET', path)).status, 401, path);
    assert.equal((await call('GET', path, { cookie: customer })).status, 403, path);
    assert.equal((await call('GET', path, { cookie: admin })).status, 200, path);
  }
  assert.equal((await post('/admin/uploads', {}, customer)).status, 403);
  const found = await call('GET', '/admin/customers?q=plain', { cookie: admin });
  assert.equal(found.body.total, 1);
  assert.equal((await call('GET', `/admin/customers/${found.body.items[0].id}`, { cookie: admin })).body.customer.email, 'plain@example.com');
  assert.equal((await call('GET', '/admin/customers/nonsense', { cookie: admin })).status, 404);
});

test('changes from another website are refused', async () => {
  const body = { email: 'login@example.com', password: 'correct horse' };
  for (const headers of [{ Origin: 'https://evil.example' }, { Origin: 'null' }, { 'Sec-Fetch-Site': 'cross-site' }]) {
    assert.equal((await post('/auth/login', body, undefined, headers)).status, 403, JSON.stringify(headers));
  }
  const own = new URL(base).origin;
  for (const headers of [{ Origin: own }, { Origin: 'http://localhost:5173' }, { 'Sec-Fetch-Site': 'same-origin' }]) {
    assert.equal((await post('/auth/logout', {}, undefined, headers)).status, 200, JSON.stringify(headers));
  }
});

test('a session stops working when it expires', async () => {
  const user = await makeUser('expired@example.com');
  let cookie;
  await createSession({ cookie: (name, value) => (cookie = `${name}=${value}`) }, user);
  assert.ok((await call('GET', '/auth/me', { cookie })).body.user);
  await Session.updateMany({ user: user._id }, { expiresAt: new Date(Date.now() - 1000) });
  assert.equal((await call('GET', '/auth/me', { cookie })).body.user, null);
});

test('too many log-in attempts are slowed down', async () => {
  process.env.NODE_ENV = 'development'; // limits are only skipped in tests
  try {
    const attempt = () => post('/auth/login', { email: 'x@example.com', password: 'wrong password' }, undefined, { 'X-Forwarded-For': '203.0.113.9' });
    const statuses = [];
    for (let i = 0; i < 11; i += 1) statuses.push((await attempt()).status);
    assert.equal(statuses[9], 401);
    assert.equal(statuses[10], 429);
  } finally {
    process.env.NODE_ENV = 'test';
  }
});

test('guessing one account from many addresses is slowed down too', async () => {
  process.env.NODE_ENV = 'development';
  try {
    const statuses = [];
    for (let i = 0; i < 31; i += 1) {
      statuses.push((await post('/auth/login', { email: 'many@example.com', password: 'wrong password' }, undefined, { 'X-Forwarded-For': `203.0.114.${i}` })).status);
    }
    assert.equal(statuses[29], 401);
    assert.equal(statuses[30], 429);
  } finally {
    process.env.NODE_ENV = 'test';
  }
});

test('without a proxy setting, a made-up X-Forwarded-For changes nothing', async () => {
  delete process.env.TRUST_PROXY;
  const direct = createApp().listen(0);
  process.env.NODE_ENV = 'development';
  try {
    const statuses = [];
    for (let i = 0; i < 11; i += 1) {
      const res = await fetch(`http://127.0.0.1:${direct.address().port}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': `198.51.100.${i}` },
        body: JSON.stringify({ email: `fake${i}@example.com`, password: 'wrong password' }),
      });
      statuses.push(res.status);
    }
    assert.equal(statuses[10], 429);
  } finally {
    process.env.NODE_ENV = 'test';
    process.env.TRUST_PROXY = '1';
    direct.close();
  }
});

test('a password link stops working when the account moves to another address', async () => {
  const user = await makeUser('mine@example.com');
  const link = await createPasswordLink(user);
  await User.updateOne({ _id: user._id }, { email: 'someone.else@example.com', emailVerified: false });
  const res = await post('/auth/reset', { token: /token=([\w-]+)/.exec(link)[1], password: 'long enough password' });
  assert.equal(res.status, 400);
  assert.equal((await User.findById(user._id)).emailVerified, false);
});

test('private links are blanked out of the log', () => {
  assert.equal(hideSecrets('/my-account/reset-password/?token=SECRET'), '/my-account/reset-password/?token=[hidden]');
  assert.equal(hideSecrets('/api/orders/BK-1?a=1&token=SECRET&b=2'), '/api/orders/BK-1?a=1&token=[hidden]&b=2');
  assert.equal(hideSecrets('/api/carts/restore/SECRET'), '/api/carts/restore/[hidden]');
  assert.equal(hideSecrets('/shop/?orderby=price'), '/shop/?orderby=price');
});
