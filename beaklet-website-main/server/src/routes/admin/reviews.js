import { Router } from 'express';
import { audit } from '../../lib/audit.js';
import { HttpError, isId, listResult, pageParams, searchRegex, wrap } from '../../lib/http.js';
import { verifiedChecker } from '../../lib/verified.js';
import { Review } from '../../models/Review.js';

const router = Router();
const STATUSES = ['pending', 'approved', 'rejected'];

const view = (r, isVerified) => ({
  id: String(r._id),
  product: r.product && { id: String(r.product._id), name: r.product.name, slug: r.product.slug },
  name: r.name,
  email: r.email,
  rating: r.rating,
  text: r.text,
  status: r.status,
  verified: isVerified(r),
  createdAt: r.createdAt,
});

router.get(
  '/',
  wrap(async (req, res) => {
    const paging = pageParams(req.query);
    const filter = {};
    if (STATUSES.includes(req.query.status)) filter.status = req.query.status;
    if (req.query.q) {
      const q = searchRegex(req.query.q);
      filter.$or = [{ name: q }, { email: q }, { text: q }];
    }
    const [reviews, total] = await Promise.all([
      Review.find(filter).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit).populate('product', 'name slug').lean(),
      Review.countDocuments(filter),
    ]);
    const isVerified = await verifiedChecker(reviews);
    res.json(listResult(reviews.map((r) => view(r, isVerified)), total, paging));
  })
);

router.patch(
  '/:id',
  wrap(async (req, res) => {
    const status = req.body?.status;
    if (!STATUSES.includes(status)) throw new HttpError(400, 'Status must be pending, approved or rejected.');
    const review = isId(req.params.id) && (await Review.findByIdAndUpdate(req.params.id, { status }, { returnDocument: 'after' }).populate('product', 'name slug').lean());
    if (!review) throw new HttpError(404, 'Review not found');
    await audit(req, 'review.status', 'review', review._id, { label: `${review.name} (${review.product?.name || 'product'})`, changes: { status } });
    res.json(view(review, await verifiedChecker([review])));
  })
);

router.delete(
  '/:id',
  wrap(async (req, res) => {
    const review = isId(req.params.id) && (await Review.findByIdAndDelete(req.params.id));
    if (!review) throw new HttpError(404, 'Review not found');
    await audit(req, 'review.delete', 'review', review._id, { label: review.name, changes: { rating: review.rating, text: review.text } });
    res.json({ ok: true });
  })
);

export default router;
