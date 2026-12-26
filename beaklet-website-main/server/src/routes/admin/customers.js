import { Router } from 'express';
import { HttpError, isId, listResult, pageParams, searchRegex, wrap } from '../../lib/http.js';
import { Order } from '../../models/Order.js';
import { User } from '../../models/User.js';

const router = Router();
// Orders that count as money received or still to be earned.
const PAID = ['processing', 'completed', 'pre_ordered'];

// Admin only, so past guest orders with the same email are shown even before they are linked.
const ordersOf = (user) => ({ $or: [{ user: user._id }, { 'customer.email': user.email }] });

const row = (user, orders) => ({
  ...user.toPublic(),
  createdAt: user.createdAt,
  orderCount: orders.length,
  totalSpentPaise: orders.filter((o) => PAID.includes(o.status)).reduce((sum, o) => sum + o.totalPaise, 0),
});

router.get(
  '/',
  wrap(async (req, res) => {
    const paging = pageParams(req.query);
    const filter = { role: 'customer' };
    if (req.query.q) {
      const q = searchRegex(req.query.q);
      filter.$or = [{ email: q }, { firstName: q }, { lastName: q }];
    }
    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit),
      User.countDocuments(filter),
    ]);
    // One query for the whole page instead of one per customer.
    const orders = await Order.find(
      { $or: [{ user: { $in: users.map((u) => u._id) } }, { 'customer.email': { $in: users.map((u) => u.email) } }] },
      'user customer.email status totalPaise'
    ).lean();
    const items = users.map((u) => row(u, orders.filter((o) => String(o.user) === String(u._id) || o.customer?.email === u.email)));
    res.json(listResult(items, total, paging));
  })
);

router.get(
  '/:id',
  wrap(async (req, res) => {
    const user = isId(req.params.id) && (await User.findById(req.params.id));
    if (!user) throw new HttpError(404, 'Customer not found');
    const orders = await Order.find(ordersOf(user), '-accessTokenHash').sort({ createdAt: -1 }).lean();
    res.json({ customer: { ...row(user, orders), shipping: user.shipping, billing: user.billing }, orders });
  })
);

export default router;
