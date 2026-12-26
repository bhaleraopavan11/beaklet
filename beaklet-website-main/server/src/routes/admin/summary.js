import { Router } from 'express';
import { Order, ORDER_STATUSES } from '../../models/Order.js';
import { Product } from '../../models/Product.js';
import { wrap } from '../../lib/http.js';

const router = Router();
const SALE = ['processing', 'pre_ordered', 'completed', 'on_hold', 'refunded']; // refunds are subtracted below
const IST_MS = 5.5 * 60 * 60 * 1000; // days and months are counted in Indian time
const istDay = (date) => new Date(date.getTime() + IST_MS).toISOString().slice(0, 10);
const net = { $sum: { $subtract: ['$totalPaise', { $ifNull: ['$refundedPaise', 0] }] } };

/** Reviews and messages are kept by other parts of the server; a missing one must not break the dashboard. */
async function countFrom(path, name, filter) {
  try {
    return await (await import(path))[name].countDocuments(filter);
  } catch {
    return 0;
  }
}

router.get(
  '/',
  wrap(async (_req, res) => {
    const today = istDay(new Date());
    const monthStart = new Date(Date.parse(`${today.slice(0, 7)}-01T00:00:00Z`) - IST_MS);
    const firstDay = new Date(Date.parse(`${today}T00:00:00Z`) - 29 * 86400000);
    const windowStart = new Date(firstDay.getTime() - IST_MS);
    const thisMonth = { status: { $in: SALE }, createdAt: { $gte: monthStart } };

    const [month, statuses, byDay, top, lowStock, newMessages, pendingReviews] = await Promise.all([
      Order.aggregate([{ $match: thisMonth }, { $group: { _id: null, total: net, orders: { $sum: 1 } } }]),
      Order.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
      Order.aggregate([
        { $match: { status: { $in: SALE }, createdAt: { $gte: windowStart } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: '+05:30' } },
            total: net,
            orders: { $sum: 1 },
          },
        },
      ]),
      Order.aggregate([
        { $match: { ...thisMonth, status: { $in: SALE.filter((s) => s !== 'refunded') } } },
        { $unwind: '$lines' },
        { $group: { _id: '$lines.slug', name: { $first: '$lines.name' }, quantity: { $sum: '$lines.quantity' } } },
        { $sort: { quantity: -1, _id: 1 } },
        { $limit: 1 },
      ]),
      Product.find(
        { trackStock: true, status: { $ne: 'archived' }, $expr: { $lte: ['$stock', '$lowStockAt'] } },
        { name: 1, slug: 1, sku: 1, stock: 1, lowStockAt: 1 }
      ).sort({ stock: 1 }).lean(),
      countFrom('../../models/Forms.js', 'Message', { handled: false }),
      countFrom('../../models/Review.js', 'Review', { status: 'pending' }),
    ]);

    const days = new Map(byDay.map((d) => [d._id, d]));
    const salesByDay = Array.from({ length: 30 }, (_, i) => {
      const date = new Date(firstDay.getTime() + i * 86400000).toISOString().slice(0, 10);
      return { date, totalPaise: days.get(date)?.total || 0, orders: days.get(date)?.orders || 0 };
    });
    const statusCounts = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0]));
    for (const s of statuses) statusCounts[s._id] = s.n;

    res.json({
      netSalesMonthPaise: month[0]?.total || 0,
      ordersMonth: month[0]?.orders || 0,
      statusCounts,
      lowStock,
      topProduct: top[0] ? { slug: top[0]._id, name: top[0].name, quantity: top[0].quantity } : null,
      newMessages,
      pendingReviews,
      salesByDay,
    });
  })
);

export default router;
