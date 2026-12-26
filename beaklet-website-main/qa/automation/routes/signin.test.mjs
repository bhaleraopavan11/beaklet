// Admin two-step sign-in, session length and the reset-password path, with the database mocked.
import assert from 'node:assert/strict';
import { scryptSync } from 'node:crypto';
import test, { beforeEach, mock } from 'node:test';
import { createApp } from '../../../server/src/app.js';
import { hashToken } from '../../../server/src/lib/auth.js';
import { hashPassword } from '../../../server/src/lib/password.js';
import { seal } from '../../../server/src/lib/secretBox.js';
import { base32Decode, hashRecoveryCode, hotp, newSecret, stepAt } from '../../../server/src/lib/totp.js';
import { AuditLog } from '../../../server/src/models/AuditLog.js';
import { Order } from '../../../server/src/models/Order.js';
import { LoginLink, Session } from '../../../server/src/models/Session.js';
import { User } from '../../../server/src/models/User.js';
import { inject, query } from './inject.mjs';

process.env.NODE_ENV = 'test';
delete process.env.MONGODB_URI;
delete process.env.ADMIN_MFA_REQUIRED;
const app = createApp();

const secret = newSecret();
const codeNow = () => hotp(base32Decode(secret), stepAt());
const PASSWORD = 'correct horse battery';
const passwordHash = await hashPassword(PASSWORD);
const account = (over = {}) => ({
  _id: 'a1',
  email: 'boss@example.com',
  role: 'admin',
  passwordHash,
  toPublic: () => ({ id: 'a1', role: over.role || 'admin' }),
  ...over,
  mfa: { enabled: true, secret: seal(secret), lastStep: 0, ...over.mfa },
});

let calls;
let user;
beforeEach(() => {
  mock.restoreAll();
  user = account();
  calls = { sessions: [], audits: [], updates: [] };
  mock.method(User, 'findOne', () => query(user));
  mock.method(User, 'updateOne', (filter, change) => {
    calls.updates.push({ filter, change });
    if (filter['mfa.recoveryCodes']) return query({ modifiedCount: filter['mfa.recoveryCodes'] === hashRecoveryCode('AAAA-BBBB-CCCC-DDDD') ? 1 : 0 });
    return query({ modifiedCount: 1 });
  });
  mock.method(User, 'findByIdAndUpdate', () => query({ mfa: { failures: 5 } }));
  mock.method(Session, 'create', async (doc) => calls.sessions.push(doc));
  mock.method(AuditLog, 'create', async (doc) => calls.audits.push(doc));
});

const login = (body) => inject(app, { method: 'POST', path: '/api/auth/login', body: { email: 'boss@example.com', password: PASSWORD, ...body } });
const lifeHours = () => (calls.sessions[0].expiresAt - Date.now()) / 3600000;

test('[MFA-01] a password alone does not sign in an admin with two-step sign-in', async () => {
  const res = await login();
  assert.equal(res.status, 401);
  assert.ok(res.body.fields.code);
  assert.equal(calls.sessions.length, 0);
  assert.equal(res.headers['set-cookie'], undefined);
});

test('[MFA-02] password and current code sign in; the admin session lasts 12 hours and is not remembered', async () => {
  const res = await login({ code: codeNow(), remember: true });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.ok(Math.abs(lifeHours() - 12) < 0.01, `life ${lifeHours()}`);
  assert.doesNotMatch(String(res.headers['set-cookie']), /Max-Age|Expires=/);
  assert.equal(calls.audits.at(-1).action, 'admin.login');
});

test('[MFA-03] a code already used is refused', async () => {
  user = account({ mfa: { lastStep: stepAt() + 1 } });
  const res = await login({ code: codeNow() });
  assert.equal(res.status, 401);
  assert.equal(calls.sessions.length, 0);
});

test('[MFA-04] a wrong code is refused and recorded, and the fifth one locks the second step', async () => {
  const wrong = codeNow() === '000000' ? '111111' : '000000';
  const res = await login({ code: wrong });
  assert.equal(res.status, 401);
  assert.ok(calls.updates.some((u) => u.change.$set?.['mfa.lockedUntil']), 'locked after the 5th failure');
  assert.equal(calls.audits.at(-1).action, 'admin.login_failed');
});

test('[MFA-05] while locked even the right code is refused', async () => {
  user = account({ mfa: { lockedUntil: new Date(Date.now() + 60_000) } });
  const res = await login({ code: codeNow() });
  assert.equal(res.status, 429);
  assert.equal(calls.sessions.length, 0);
});

test('[MFA-06] a recovery code works once and is removed', async () => {
  const res = await login({ code: 'aaaa bbbb cccc dddd' });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.ok(calls.updates.some((u) => u.change.$pull?.['mfa.recoveryCodes']));
  assert.equal(calls.audits.at(-1).changes.twoStep, 'recovery');
});

test('[MFA-07] the password reset link does not skip the second step', async () => {
  mock.method(LoginLink, 'findOneAndDelete', () => query({ user: 'a1', email: 'boss@example.com' }));
  mock.method(User, 'findById', () => query({ ...account(), save: async () => {} }));
  mock.method(Session, 'deleteMany', () => query({}));
  mock.method(Order, 'updateMany', () => query({ modifiedCount: 0 }));
  const res = await inject(app, { method: 'POST', path: '/api/auth/reset', body: { token: 't', password: 'another long password' } });
  assert.deepEqual(res.body, { user: null, signInRequired: true });
  assert.equal(calls.sessions.length, 0);
});

test('[AUTH-SESSION-01] customers keep "remember me" for 30 days', async () => {
  user = account({ role: 'customer', mfa: { enabled: false } });
  const res = await login({ remember: true });
  assert.equal(res.status, 200);
  assert.match(String(res.headers['set-cookie']), /Max-Age=2592000.*HttpOnly.*SameSite=Lax/i);
});

test('[AUTH-SESSION-02] an admin session left from before the 12-hour rule no longer works', async () => {
  let hoursLeft;
  mock.method(Session, 'findOne', async () => ({ user: 'a1', expiresAt: new Date(Date.now() + hoursLeft * 3600000) }));
  mock.method(User, 'findById', () => query(user));
  const me = async () => (await inject(app, { path: '/api/auth/me', headers: { cookie: 'bk_session=abc' } })).body.user;
  hoursLeft = 20 * 24;
  assert.equal(await me(), null);
  hoursLeft = 11;
  assert.equal((await me()).role, 'admin');
  user = account({ role: 'customer' });
  hoursLeft = 20 * 24;
  assert.equal((await me()).role, 'customer');
});

test('[AUTH-HASH-01] an older password hash is upgraded at sign-in', async () => {
  const legacy = `scrypt$0f0f$${scryptSync(PASSWORD, '0f0f', 64).toString('hex')}`;
  user = account({ role: 'customer', passwordHash: legacy, mfa: { enabled: false } });
  assert.equal((await login()).status, 200);
  const upgrade = calls.updates.find((u) => u.change.passwordHash);
  assert.match(upgrade.change.passwordHash, /\$32768\$8\$3$/);
});

test('[MFA-08] when two-step sign-in is required, an admin without it can only set it up', async () => {
  process.env.ADMIN_MFA_REQUIRED = 'true';
  try {
    mock.method(Session, 'findOne', (filter) => query(filter.tokenHash === hashToken('tok') ? { user: 'a1' } : null));
    mock.method(User, 'findById', () => query(account({ mfa: { enabled: false } })));
    const headers = { cookie: 'bk_session=tok' };
    const blocked = await inject(app, { path: '/api/admin/summary', headers });
    assert.equal(blocked.status, 403);
    assert.deepEqual(blocked.body.fields, { mfa: 'setup' });
    const allowed = await inject(app, { path: '/api/admin/security', headers });
    assert.equal(allowed.status, 200, JSON.stringify(allowed.body));
    assert.equal(allowed.body.required, true);
  } finally {
    delete process.env.ADMIN_MFA_REQUIRED;
  }
});
