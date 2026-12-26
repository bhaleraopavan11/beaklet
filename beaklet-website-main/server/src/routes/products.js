import { Router } from 'express';
import { Product } from '../models/Product.js';
import { HttpError, wrap } from '../lib/http.js';

const router = Router();

/** Shoppers do not get internal figures (how many are left, old ids). "Sold out" is worked out here. */
function forShop(p) {
  const { stock, lowStockAt, wpId, ...shown } = p;
  return { ...shown, inStock: p.inStock !== false && (!p.trackStock || stock > 0) };
}

// GET /api/products          all published products, in collection order
// GET /api/products?type=pen only pens
router.get(
  '/',
  wrap(async (req, res) => {
    const filter = { status: 'published' };
    if (req.query.type) filter.type = String(req.query.type);
    const products = await Product.find(filter).sort({ order: 1 }).lean();
    res.set('Cache-Control', 'public, max-age=60');
    res.json(products.map(forShop));
  })
);

// GET /api/products/:slug   (an admin may preview a draft)
router.get(
  '/:slug',
  wrap(async (req, res) => {
    const isAdmin = req.user?.role === 'admin';
    const filter = { slug: String(req.params.slug) };
    if (!isAdmin) filter.status = 'published';
    const product = await Product.findOne(filter).lean();
    if (!product) throw new HttpError(404, 'Product not found');
    res.set('Cache-Control', isAdmin ? 'private, no-store' : 'public, max-age=60');
    res.json(forShop(product));
  })
);

export default router;
