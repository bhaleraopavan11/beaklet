// Product reviews: anyone may write one, but it shows only after the owner approves it.
import { Router } from 'express';
import { authLimiter } from '../lib/auth.js';
import { HttpError, isEmail, str, wrap } from '../lib/http.js';
import { verifiedChecker } from '../lib/verified.js';
import { Product } from '../models/Product.js';
import { Review } from '../models/Review.js';

const router = Router();

async function findProduct(req) {
  const filter = { slug: String(req.params.slug) };
  if (req.user?.role !== 'admin') filter.status = 'published';
  const product = await Product.findOne(filter).lean();
  if (!product) throw new HttpError(404, 'Product not found');
  return product;
}

router.get(
  '/:slug/reviews',
  wrap(async (req, res) => {
    const product = await findProduct(req);
    const approved = { product: product._id, status: 'approved' };
    // The database counts and averages, so a popular product does not load every review.
    const [reviews, [stats]] = await Promise.all([
      Review.find(approved).sort({ createdAt: -1 }).limit(100).lean(),
      Review.aggregate([{ $match: approved }, { $group: { _id: null, count: { $sum: 1 }, stars: { $sum: '$rating' } } }]),
    ]);
    const isVerified = await verifiedChecker(reviews);
    const count = stats?.count || 0;
    res.json({
      // Built field by field: the email address must never appear here.
      items: reviews.map((r) => ({ name: r.name, rating: r.rating, text: r.text, createdAt: r.createdAt, verified: isVerified(r) })),
      count,
      average: count ? Math.round((stats.stars / count) * 10) / 10 : 0,
    });
  })
);

router.post(
  '/:slug/reviews',
  authLimiter(5),
  wrap(async (req, res) => {
    const body = req.body || {};
    if (body.website) return res.status(201).json({ ok: true, pending: true }); // honeypot: a bot
    const product = await findProduct(req);
    if (product.reviewsEnabled === false) throw new HttpError(403, 'Reviews are closed for this product.');

    const doc = { product: product._id, name: str(body.name, 80), email: str(body.email, 200).toLowerCase(), rating: Number(body.rating), text: str(body.text, 2000) };
    const problems = {};
    if (!doc.name) problems.name = 'Please enter your name.';
    if (!isEmail(doc.email)) problems.email = 'Please enter a valid email address.';
    if (!Number.isInteger(doc.rating) || doc.rating < 1 || doc.rating > 5) problems.rating = 'Please choose 1 to 5 stars.';
    if (!doc.text) problems.text = 'Please write your review.';
    if (Object.keys(problems).length) throw new HttpError(400, 'Please check the highlighted fields.', problems);

    await Review.create({ ...doc, user: req.user?._id || null });
    res.status(201).json({ ok: true, pending: true });
  })
);

export default router;
