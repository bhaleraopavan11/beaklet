// The same figures with fewer database queries, with the database mocked.
import assert from 'node:assert/strict';
import test, { mock } from 'node:test';
import { createApp } from '../../../server/src/app.js';
import { hashToken } from '../../../server/src/lib/auth.js';
import { Order } from '../../../server/src/models/Order.js';
import { Product } from '../../../server/src/models/Product.js';
import { Review } from '../../../server/src/models/Review.js';
import { Session } from '../../../server/src/models/Session.js';
import { User } from '../../../server/src/models/User.js';
import { inject, query } from './inject.mjs';

process.env.NODE_ENV = 'test';
const app = createApp();

test('[PERF-01] the customer list reads all orders for the page in one query, with the same totals', async () => {
  const customer = (id, email) => ({ _id: id, email, createdAt: new Date(), toPublic: () => ({ id, email }) });
  mock.method(Session, 'findOne', (filter) => query(filter.tokenHash === hashToken('tok') ? { user: 'adm' } : null));
  mock.method(User, 'findById', () => query({ _id: 'adm', role: 'admin', mfa: {} }));
  mock.method(User, 'find', () => query([customer('u1', 'a@x.com'), customer('u2', 'b@x.com')]));
  mock.method(User, 'countDocuments', () => query(2));
  const orders = mock.method(Order, 'find', () =>
    query([
      { user: 'u1', customer: { email: 'a@x.com' }, status: 'completed', totalPaise: 100 },
      { customer: { email: 'a@x.com' }, status: 'cancelled', totalPaise: 50 }, // guest order, same email
      { user: 'u2', customer: { email: 'other@x.com' }, status: 'processing', totalPaise: 70 },
    ])
  );
  const res = await inject(app, { path: '/api/admin/customers', headers: { cookie: 'bk_session=tok' } });
  assert.equal(orders.mock.callCount(), 1);
  assert.deepEqual(
    res.body.items.map((c) => [c.id, c.orderCount, c.totalSpentPaise]),
    [['u1', 2, 100], ['u2', 1, 70]]
  );
});

test('[PERF-02] review count and average come from the database; only 100 reviews are loaded', async () => {
  mock.method(Product, 'findOne', () => query({ _id: 'p1' }));
  let limit;
  mock.method(Review, 'find', () => {
    const chain = query([{ name: 'M', rating: 4, text: 't', createdAt: 0 }]);
    chain.limit = (n) => ((limit = n), chain);
    return chain;
  });
  mock.method(Review, 'aggregate', async () => [{ count: 250, stars: 1130 }]);
  const res = await inject(app, { path: '/api/products/beaklet-kyoto/reviews' });
  assert.equal(limit, 100);
  assert.deepEqual([res.body.count, res.body.average, res.body.items.length], [250, 4.5, 1]);
  assert.equal(res.body.items[0].email, undefined);
});
