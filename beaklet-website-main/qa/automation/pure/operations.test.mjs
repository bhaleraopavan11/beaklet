// Production operations: settings checks, readiness, clean shutdown, logs and headers.
import assert from 'node:assert/strict';
import test from 'node:test';
import { checkConfig } from '../../../server/src/lib/config.js';
import { databaseStatus } from '../../../server/src/lib/health.js';
import { formatLine } from '../../../server/src/lib/logger.js';
import { createShutdown } from '../../../server/src/lib/shutdown.js';

const production = {
  NODE_ENV: 'production',
  MONGODB_URI: 'mongodb+srv://cluster.example/beaklet',
  PUBLIC_URL: 'https://beaklet.com',
  TRUST_PROXY: '1',
  RAZORPAY_KEY_ID: 'rzp_live_x',
  RAZORPAY_KEY_SECRET: 's',
  RAZORPAY_WEBHOOK_SECRET: 'w',
  SMTP_URL: 'smtps://x',
  UPLOAD_DIR: '/data/uploads',
  MFA_SECRET_KEY: 'k'.repeat(32),
};

test('[CFG-01] a complete production configuration passes without warnings', () => {
  assert.deepEqual(checkConfig(production), { errors: [], warnings: [] });
});

test('[CFG-02] missing or unsafe production settings stop the start', () => {
  const errorsFor = (over) => checkConfig({ ...production, ...over }).errors.join(' ');
  assert.match(errorsFor({ MONGODB_URI: '' }), /MONGODB_URI/);
  assert.match(errorsFor({ PUBLIC_URL: '' }), /PUBLIC_URL/);
  assert.match(errorsFor({ PUBLIC_URL: 'http://beaklet.com' }), /https/);
  assert.equal(errorsFor({ PUBLIC_URL: 'http://localhost:4000' }), '', 'docker compose on one machine');
  assert.match(errorsFor({ RAZORPAY_WEBHOOK_SECRET: '' }), /WEBHOOK/);
  assert.match(errorsFor({ RAZORPAY_API_URL: 'http://fake' }), /RAZORPAY_API_URL/);
  assert.match(errorsFor({ ADMIN_MFA_REQUIRED: 'true', MFA_SECRET_KEY: '' }), /MFA_SECRET_KEY/);
  assert.match(errorsFor({ TRUST_PROXY: 'yes' }), /TRUST_PROXY/);
});

test('[CFG-03] live keys are refused outside production; test keys without a webhook are fine there', () => {
  assert.match(checkConfig({ RAZORPAY_KEY_ID: 'rzp_live_x', RAZORPAY_KEY_SECRET: 's' }).errors.join(), /LIVE/);
  assert.deepEqual(checkConfig({ RAZORPAY_KEY_ID: 'rzp_test_x', RAZORPAY_KEY_SECRET: 's' }).errors, []);
  assert.match(checkConfig({ RAZORPAY_KEY_ID: 'rzp_test_x' }).errors.join(), /both/);
  assert.ok(!checkConfig({ ...production, MONGODB_URI: 'http://secret-host' }).errors.join().includes('secret-host'), 'values never echoed');
});

test('[OPS-01] the database counts as down unless it answers a ping in time', async () => {
  const db = (ping) => ({ readyState: 1, db: { admin: () => ({ ping }) } });
  assert.equal(await databaseStatus(db(async () => ({ ok: 1 }))), 'up');
  assert.equal(await databaseStatus({ readyState: 0 }), 'down');
  assert.equal(await databaseStatus(db(async () => { throw new Error('no'); })), 'down');
  assert.equal(await databaseStatus(db(() => new Promise(() => {})), 20), 'down');
});

test('[OPS-02] shutdown waits for requests, closes the database and exits once', async () => {
  const steps = [];
  const server = { close: (done) => setTimeout(() => (steps.push('requests finished'), done()), 10), closeIdleConnections() {} };
  const shutdown = createShutdown({
    server,
    log: { info() {}, error() {} },
    onStart: () => steps.push('not ready'),
    close: async () => steps.push('database closed'),
    exit: (code) => steps.push(`exit ${code}`),
  });
  await Promise.all([shutdown('SIGTERM'), shutdown('SIGINT')]);
  assert.deepEqual(steps, ['not ready', 'requests finished', 'database closed', 'exit 0']);
});

test('[OPS-03] log lines are JSON in production and never contain secrets or private links', () => {
  const line = formatLine('error', 'failed at /cart/restore/abc123', { password: 'p', headers: { authorization: 'Basic x' }, url: '/x?token=t0k' }, { json: true });
  const parsed = JSON.parse(line);
  assert.equal(parsed.level, 'error');
  for (const secret of ['abc123', 't0k', 'Basic x', '"p"']) assert.ok(!line.includes(secret), secret);
});
