import { Router } from 'express';
import { listResult, pageParams, searchRegex, wrap } from '../../lib/http.js';
import { AbandonedCart } from '../../models/AbandonedCart.js';

const router = Router();

router.get(
  '/',
  wrap(async (req, res) => {
    const paging = pageParams(req.query);
    const filter = { 'items.0': { $exists: true } };
    if (req.query.q) filter.email = searchRegex(req.query.q);
    const [items, total] = await Promise.all([
      // Only these fields: the link tokens stay on the server.
      AbandonedCart.find(filter, 'email items couponCode capturedAt reminderSentAt unsubscribed')
        .sort({ capturedAt: -1 })
        .skip(paging.skip)
        .limit(paging.limit)
        .lean(),
      AbandonedCart.countDocuments(filter),
    ]);
    res.json(listResult(items, total, paging));
  })
);

export default router;
