import { Router } from 'express';
import { audit } from '../../lib/audit.js';
import { listResult, pageParams, searchRegex, wrap } from '../../lib/http.js';
import { Subscriber } from '../../models/Forms.js';

const router = Router();

function filterFrom(query) {
  const filter = {};
  if (['newsletter', 'launch'].includes(query.list)) filter.list = query.list;
  if (query.q) filter.email = searchRegex(query.q);
  return filter;
}

router.get(
  '/',
  wrap(async (req, res) => {
    const paging = pageParams(req.query);
    const filter = filterFrom(req.query);
    const [items, total] = await Promise.all([
      Subscriber.find(filter).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit).lean(),
      Subscriber.countDocuments(filter),
    ]);
    res.json(listResult(items, total, paging));
  })
);

// A cell starting with = + - @ would run as a formula when opened in Excel: a leading quote stops that.
const cell = (v) => `"${String(v).replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`;

router.get(
  '/export.csv',
  wrap(async (req, res) => {
    const all = await Subscriber.find(filterFrom(req.query)).sort({ createdAt: -1 }).lean();
    await audit(req, 'export.subscribers', 'subscriber', undefined, { label: `${all.length} addresses` });
    const rows = all.map((s) => [s.email, s.list, s.createdAt.toISOString()].map(cell).join(','));
    res.set('Cache-Control', 'no-store');
    res.attachment('subscribers.csv').send(['email,list,signed_up', ...rows].join('\r\n'));
  })
);

export default router;
