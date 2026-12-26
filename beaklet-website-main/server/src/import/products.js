// Old order lines and reviews point at WordPress product ids. Find the matching product here.
import { Product } from '../models/Product.js';

const norm = (value) => String(value ?? '').trim().toLowerCase();

/** Returns find({ id, sku, slug, name }) -> product or undefined, trying the most reliable clue first. */
export async function productFinder() {
  const products = await Product.find({}, { wpId: 1, sku: 1, slug: 1, name: 1 }).lean();
  const index = (field) => new Map(products.filter((p) => p[field]).map((p) => [norm(p[field]), p]));
  const [byId, bySku, bySlug, byName] = ['wpId', 'sku', 'slug', 'name'].map(index);
  return ({ id, sku, slug, name }) =>
    byId.get(norm(id)) || bySku.get(norm(sku)) || bySlug.get(norm(slug)) || byName.get(norm(name));
}
