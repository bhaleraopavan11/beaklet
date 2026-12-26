// Turn the admin's product form into clean values. Only fields listed here can ever be written.
import { HttpError, str } from './http.js';

const slugify = (v) => str(v, 100).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const texts = (v) => (Array.isArray(v) ? v.map((x) => str(x, 3000)).filter(Boolean).slice(0, 30) : []);
const bool = (v) => v === true || v === 'true';
const object = (v) => (v && typeof v === 'object' ? v : {});
const optionalNumber = (v) => (v === null || v === undefined || String(v).trim() === '' ? undefined : Number(v));

const FIELDS = {
  sku: (v) => str(v, 40),
  name: (v) => str(v, 120),
  city: (v) => str(v, 120),
  key: (v) => slugify(v),
  order: (v) => Math.trunc(Number(v)) || 0,
  currency: () => 'INR',
  ink: (v) => str(v, 30),
  inkForeground: (v) => str(v, 30),
  cardCta: (v) => str(v, 80),
  tagline: (v) => str(v, 300),
  shortDescription: (v) => str(v, 3000),
  category: (v) => str(v, 80),
  details: texts,
  story: texts,
  nibs: (v) =>
    (Array.isArray(v) ? v : [])
      .map((n) => ({ code: str(n?.code, 10), label: str(n?.label, 60) }))
      .filter((n) => n.code),
  images: (v) => Object.fromEntries(['main', 'pdp', 'cover', 'map'].map((k) => [k, str(object(v)[k], 500)])),
  model3d: (v) => str(v, 500),
  comingSoon: bool,
  inStock: bool,
  trackStock: bool,
  reviewsEnabled: bool,
  weightGrams: optionalNumber,
  dimensionsCm: (v) => Object.fromEntries(['l', 'w', 'h'].map((k) => [k, optionalNumber(object(v)[k])])),
  preOrder: (v) => {
    const date = new Date(object(v).availableOn || '');
    return { enabled: bool(object(v).enabled), availableOn: Number.isNaN(date.getTime()) ? undefined : date };
  },
};

// Only numbers and digit strings: Number() would read "  ", [] or false as 0 and give a product away.
const whole = (v) =>
  (typeof v === 'number' || (typeof v === 'string' && /^\d+$/.test(v.trim()))) && Number.isInteger(Number(v)) && Number(v) >= 0;

/** `creating` fills in what a new product needs; otherwise only the fields that were sent are changed. */
export function readProduct(body = {}, { creating = false } = {}) {
  const problems = {};
  const out = {};
  for (const [field, clean] of Object.entries(FIELDS)) if (body[field] !== undefined) out[field] = clean(body[field]);

  if (creating || body.slug !== undefined) {
    out.slug = slugify(body.slug || body.name);
    if (!out.slug) problems.slug = 'Please enter an address for the product.';
  }
  for (const field of ['name', 'sku']) {
    if ((creating || body[field] !== undefined) && !out[field]) problems[field] = `Please enter the ${field === 'sku' ? 'product code' : 'name'}.`;
  }
  for (const field of ['pricePaise', 'stock', 'lowStockAt']) {
    if (body[field] === undefined && !(creating && field === 'pricePaise')) continue;
    if (whole(body[field])) out[field] = Number(body[field]);
    else problems[field] = 'Enter a whole number, 0 or more.';
  }
  for (const [field, allowed] of [['status', ['draft', 'published', 'archived']], ['type', ['pen', 'giftbox', 'accessory']]]) {
    if (body[field] === undefined) continue;
    if (allowed.includes(body[field])) out[field] = body[field];
    else problems[field] = 'Not a valid choice.';
  }
  if (Object.keys(problems).length) throw new HttpError(400, 'Please check the highlighted fields.', problems);
  if (creating) {
    out.city ||= out.name;
    out.key ||= out.slug;
  }
  return out;
}
