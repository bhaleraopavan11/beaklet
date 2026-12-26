// The activity log: read only.
import { Router } from 'express';
import { listResult, pageParams, searchRegex, str, wrap } from '../../lib/http.js';
import { AuditLog } from '../../models/AuditLog.js';

const router = Router();

// ?entity=order|product|coupon|settings|user|review|message, ?q= action, person or name
router.get(
  '/',
  wrap(async (req, res) => {
    const page = pageParams(req.query);
    const filter = {};
    const entity = str(req.query.entity, 40);
    if (entity) filter.entity = entity;
    const q = str(req.query.q, 100) && searchRegex(req.query.q);
    if (q) filter.$or = [{ action: q }, { actorEmail: q }, { label: q }];
    const [items, total] = await Promise.all([
      AuditLog.find(filter).sort({ at: -1 }).skip(page.skip).limit(page.limit).lean(),
      AuditLog.countDocuments(filter),
    ]);
    res.json(listResult(items, total, page));
  })
);

export default router;
