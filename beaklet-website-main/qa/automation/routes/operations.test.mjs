// Health checks and response headers on the real app, with a stand-in database connection.
import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import { createApp } from '../../../server/src/app.js';
import { inject } from './inject.mjs';

process.env.NODE_ENV = 'test';
const app = createApp();

/** Make mongoose look connected (or not) for one test: own properties that shadow the real ones. */
function database(t, { state, ping = async () => ({ ok: 1 }) }) {
  Object.defineProperty(mongoose.connection, 'readyState', { configurable: true, get: () => state });
  Object.defineProperty(mongoose.connection, 'db', { configurable: true, value: { admin: () => ({ ping }) } });
  t.after(() => {
    delete mongoose.connection.readyState;
    delete mongoose.connection.db;
  });
}

test('[OPS-BUG002] health reports 503 while the database is down, liveness stays up', async (t) => {
  database(t, { state: 0 });
  const health = await inject(app, { path: '/api/health' });
  assert.equal(health.status, 503);
  assert.equal(health.body.database, 'down');
  assert.equal((await inject(app, { path: '/api/health/live' })).status, 200);
});

test('[OPS-04] health is 200 when the database answers, and 503 while shutting down', async (t) => {
  database(t, { state: 1 });
  const up = await inject(app, { path: '/api/health/ready' });
  assert.equal(up.status, 200, JSON.stringify(up.body));
  app.locals.stopping = true;
  t.after(() => (app.locals.stopping = false));
  assert.equal((await inject(app, { path: '/api/health' })).status, 503);
});

test('[OPS-06] an index the database cannot build is logged', async (t) => {
  const { connectDb } = await import('../../../server/src/db.js');
  const { Order } = await import('../../../server/src/models/Order.js');
  const uri = process.env.MONGODB_URI;
  process.env.MONGODB_URI = 'mongodb://db.invalid/beaklet';
  t.after(() => {
    if (uri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = uri;
  });
  t.mock.method(mongoose, 'connect', async () => mongoose);
  t.mock.method(console, 'log', () => {});
  const errors = t.mock.method(console, 'error', () => {});
  await connectDb();
  Order.emit('index', new Error('E11000 duplicate key'));
  assert.match(String(errors.mock.calls[0]?.arguments[0]), /database index not built.*Order.*E11000/);
});

test('[OPS-05] security headers, request ids and no-store on private pages', async () => {
  const res = await inject(app, { method: 'POST', path: '/api/auth/logout', headers: { 'x-request-id': 'abcdef123456' } });
  assert.match(res.headers['permissions-policy'], /camera=\(\)/);
  assert.ok(res.headers['content-security-policy']);
  assert.equal(res.headers['x-request-id'], 'abcdef123456');
  assert.equal(res.headers['cache-control'], 'no-store');
  const other = await inject(app, { path: '/api/health/live', headers: { 'x-request-id': '<bad>' } });
  assert.match(other.headers['x-request-id'], /^[0-9a-f-]{36}$/);
});
