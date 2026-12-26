// Back-office routes and background email, with the database mocked.
import assert from 'node:assert/strict';
import test, { beforeEach, mock } from 'node:test';
import { createApp } from '../../../server/src/app.js';
import { hashToken } from '../../../server/src/lib/auth.js';
import { mailCustomer, mailShop } from '../../../server/src/lib/orderViews.js';
import { AuditLog } from '../../../server/src/models/AuditLog.js';
import { Order } from '../../../server/src/models/Order.js';
import { Product } from '../../../server/src/models/Product.js';
import { Session } from '../../../server/src/models/Session.js';
import { Setting } from '../../../server/src/models/Setting.js';
import { User } from '../../../server/src/models/User.js';
import { inject, query } from './inject.mjs';

process.env.NODE_ENV = 'test';
delete process.env.MONGODB_URI;
delete process.env.ADMIN_MFA_REQUIRED;
const app = createApp();
const ID = '0123456789abcdef01234567';

let role;
let audits;
beforeEach(() => {
  mock.restoreAll();
  role = 'admin';
  audits = [];
  mock.method(Session, 'findOne', (filter) => query(filter.tokenHash === hashToken('tok') ? { user: 'u1' } : null));
  mock.method(User, 'findById', () => query({ _id: 'u1', email: 'boss@example.com', role, mfa: { enabled: false } }));
  mock.method(AuditLog, 'create', async (doc) => audits.push(doc));
});

const call = (method, path, body, headers = { cookie: 'bk_session=tok' }) => inject(app, { method, path: `/api${path}`, body, headers });

test('[ADMIN-ACCESS-01] the new admin pages are closed to visitors and customers', async () => {
  for (const path of ['/admin/audit', '/admin/security']) {
    assert.equal((await call('GET', path, undefined, {})).status, 401, path);
    role = 'customer';
    assert.equal((await call('GET', path)).status, 403, path);
    role = 'admin';
  }
});

test('[AUDIT-02] a price change records who, what, before and after', async () => {
  mock.method(Product, 'findById', () => query({ _id: ID, name: 'Kyoto', pricePaise: 375300 }));
  mock.method(Product, 'findOneAndUpdate', () => query({ _id: ID, name: 'Kyoto', pricePaise: 350000 }));
  const res = await call('PUT', `/admin/products/${ID}`, { pricePaise: 350000 });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(audits.length, 1);
  assert.deepEqual(
    { action: audits[0].action, actor: audits[0].actorEmail, label: audits[0].label, changes: audits[0].changes, ip: audits[0].ip },
    { action: 'product.update', actor: 'boss@example.com', label: 'Kyoto', changes: { pricePaise: [375300, 350000] }, ip: '203.0.113.1' }
  );
});

test('[ADMIN-BUG009] a refused status change saves no tracking details', async () => {
  mock.method(Order, 'findOne', () => query({ _id: ID, number: 'BK-1', status: 'completed', shipment: {} }));
  const saved = mock.method(Order, 'findByIdAndUpdate', () => query({}));
  const res = await call('PATCH', '/admin/orders/BK-1', { status: 'processing', trackingNumber: 'T1' });
  assert.equal(res.status, 400);
  assert.equal(saved.mock.callCount(), 0);
  assert.equal(audits.length, 0);
});

test('[ADMIN-REFUND-01] a refund amount that is not a number is refused before anything is reserved', async () => {
  mock.method(Order, 'findOne', () => query({ _id: ID, number: 'BK-1', payment: { paidAt: new Date() } }));
  const reserve = mock.method(Order, 'findOneAndUpdate', () => query(null));
  for (const amountPaise of [true, [5], '1.5', '']) {
    assert.equal((await call('POST', '/admin/orders/BK-1/refund', { amountPaise })).status, 400, JSON.stringify(amountPaise));
  }
  assert.equal(reserve.mock.callCount(), 0);
});

test('[REL-BUG003] a database error while emailing is logged, never thrown', async (t) => {
  t.mock.method(console, 'error', () => {});
  mock.method(Order, 'updateOne', () => Promise.reject(new Error('database hiccup')));
  mock.method(Setting, 'findById', () => ({ lean: () => Promise.reject(new Error('database hiccup')) }));
  await assert.doesNotReject(mailCustomer('order_received', { _id: ID, number: 'BK-1', customer: { email: 'a@b.co' } }));
  await assert.doesNotReject(mailShop('order_new_shop', {}));
  assert.equal(console.error.mock.callCount(), 2);
});
