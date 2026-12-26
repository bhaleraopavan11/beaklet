import { Router } from 'express';
import { Product } from '../../models/Product.js';
import { audit } from '../../lib/audit.js';
import { diff } from '../../lib/auditDiff.js';
import { HttpError, isId, listResult, pageParams, searchRegex, str, wrap } from '../../lib/http.js';
import { readProduct } from '../../lib/productInput.js';

const router = Router();
const notFound = () => new HttpError(404, 'Product not found');
const idOf = (req) => {
  if (!isId(req.params.id)) throw notFound();
  return req.params.id;
};

/** A repeated address or code becomes a message under the right box. */
async function save(work) {
  try {
    return await work();
  } catch (err) {
    if (err.code === 11000) {
      const field = Object.keys(err.keyPattern || {})[0] || 'slug';
      const message = field === 'sku' ? 'Another product already uses this code.' : 'Another product already uses this address.';
      throw new HttpError(400, message, { [field]: message });
    }
    if (err.name === 'ValidationError' || err.name === 'CastError') throw new HttpError(400, 'Please check the values entered.');
    throw err;
  }
}

router.get(
  '/',
  wrap(async (req, res) => {
    const filter = {};
    if (['draft', 'published', 'archived'].includes(req.query.status)) filter.status = req.query.status;
    const q = str(req.query.q, 100) && searchRegex(req.query.q);
    if (q) filter.$or = [{ name: q }, { sku: q }, { slug: q }];
    const page = pageParams(req.query);
    const [items, total] = await Promise.all([
      Product.find(filter).sort({ order: 1, createdAt: 1 }).skip(page.skip).limit(page.limit).lean(),
      Product.countDocuments(filter),
    ]);
    res.json(listResult(items, total, page));
  })
);

router.post(
  '/',
  wrap(async (req, res) => {
    const data = readProduct(req.body, { creating: true });
    const product = await save(() => Product.create(data));
    const changes = diff({}, data, ['sku', 'pricePaise', 'status', 'stock'].filter((k) => data[k] !== undefined));
    await audit(req, 'product.create', 'product', product._id, { label: product.name, changes });
    res.status(201).json(product);
  })
);

router.get(
  '/:id',
  wrap(async (req, res) => {
    const product = await Product.findById(idOf(req)).lean();
    if (!product) throw notFound();
    res.json(product);
  })
);

router.put(
  '/:id',
  wrap(async (req, res) => {
    const data = readProduct(req.body);
    const id = idOf(req);
    const filter = { _id: id };
    // Orders change the stock while the form is open, so a new number only applies if the old one still holds.
    if (data.stock !== undefined) {
      const was = req.body.stockWas;
      if (!Number.isInteger(was)) {
        throw new HttpError(400, 'Reload the page before changing the stock.', { stock: 'Reload the page before changing the stock.' });
      }
      filter.stock = was === 0 ? { $in: [0, null] } : was;
    }
    const before = await Product.findById(id).lean();
    const product = await save(() => Product.findOneAndUpdate(filter, { $set: data }, { returnDocument: 'after', runValidators: true }));
    if (!product) {
      const current = await Product.findById(id).lean();
      if (!current) throw notFound();
      const message = `The stock changed while you were editing: there are ${current.stock || 0} now. Check your number and save again.`;
      throw new HttpError(409, message, { stock: message });
    }
    const changes = diff(before, product, Object.keys(data));
    if (Object.keys(changes).length) await audit(req, 'product.update', 'product', id, { label: product.name, changes });
    res.json(product);
  })
);

// "Delete" only archives: old orders still point at the product.
router.delete(
  '/:id',
  wrap(async (req, res) => {
    const product = await Product.findByIdAndUpdate(idOf(req), { $set: { status: 'archived' } }, { returnDocument: 'after' });
    if (!product) throw notFound();
    await audit(req, 'product.archive', 'product', product._id, { label: product.name });
    res.json(product);
  })
);

export default router;
