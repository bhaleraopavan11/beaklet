import { Router } from 'express';
import { Coupon } from '../../models/Coupon.js';
import { audit } from '../../lib/audit.js';
import { diff } from '../../lib/auditDiff.js';
import { HttpError, isId, listResult, pageParams, searchRegex, str, wrap } from '../../lib/http.js';

const router = Router();
const notFound = () => new HttpError(404, 'Coupon not found');
const idOf = (req) => {
  if (!isId(req.params.id)) throw notFound();
  return req.params.id;
};

// usedCount is never writable: it is kept by the orders themselves.
function readCoupon(body = {}, creating = false) {
  const out = {};
  const problems = {};
  if (creating || body.code !== undefined) {
    out.code = str(body.code, 40).toUpperCase();
    if (!/^[A-Z0-9_-]{3,40}$/.test(out.code)) problems.code = 'Use 3 to 40 letters, numbers, - or _.';
  }
  for (const [field, max] of [['percent', 100], ['perCustomer', 100]]) {
    if (body[field] === undefined && !(creating && field === 'percent')) continue;
    out[field] = Number(body[field]);
    if (!Number.isInteger(out[field]) || out[field] < 1 || out[field] > max) problems[field] = `Enter a whole number from 1 to ${max}.`;
  }
  if (body.active !== undefined) out.active = body.active === true || body.active === 'true';
  if (body.group !== undefined) out.group = str(body.group, 40).toUpperCase();
  if (body.description !== undefined) out.description = str(body.description, 300);
  if (body.expiresAt !== undefined) {
    out.expiresAt = body.expiresAt ? new Date(String(body.expiresAt)) : null;
    if (out.expiresAt && Number.isNaN(out.expiresAt.getTime())) problems.expiresAt = 'That is not a date.';
  }
  if (Object.keys(problems).length) throw new HttpError(400, 'Please check the highlighted fields.', problems);
  return out;
}

async function save(work) {
  try {
    return await work();
  } catch (err) {
    if (err.code !== 11000) throw err;
    throw new HttpError(400, 'That code already exists.', { code: 'That code already exists.' });
  }
}

router.get(
  '/',
  wrap(async (req, res) => {
    const filter = str(req.query.q, 40) ? { code: searchRegex(req.query.q) } : {};
    const page = pageParams(req.query);
    const [items, total] = await Promise.all([
      Coupon.find(filter).sort({ createdAt: -1 }).skip(page.skip).limit(page.limit).lean(),
      Coupon.countDocuments(filter),
    ]);
    res.json(listResult(items, total, page));
  })
);

router.post(
  '/',
  wrap(async (req, res) => {
    const data = readCoupon(req.body, true);
    const coupon = await save(() => Coupon.create(data));
    await audit(req, 'coupon.create', 'coupon', coupon._id, { label: coupon.code, changes: diff({}, data) });
    res.status(201).json(coupon);
  })
);

router.put(
  '/:id',
  wrap(async (req, res) => {
    const data = readCoupon(req.body);
    const id = idOf(req);
    const before = await Coupon.findById(id).lean();
    const coupon = await save(() => Coupon.findByIdAndUpdate(id, { $set: data }, { returnDocument: 'after', runValidators: true }));
    if (!coupon) throw notFound();
    const changes = diff(before, coupon, Object.keys(data));
    if (Object.keys(changes).length) await audit(req, 'coupon.update', 'coupon', id, { label: coupon.code, changes });
    res.json(coupon);
  })
);

router.delete(
  '/:id',
  wrap(async (req, res) => {
    const coupon = await Coupon.findByIdAndDelete(idOf(req));
    if (!coupon) throw notFound();
    await audit(req, 'coupon.delete', 'coupon', coupon._id, { label: coupon.code });
    res.json({ ok: true });
  })
);

export default router;
