// Turning a saved product into what the form boxes hold, and back again.
import { dateInput, paiseToRupees, rupeesToPaise } from './format.js';

const paragraphs = (list) => (list || []).join('\n\n');
const toList = (text) => text.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean);
const slugify = (text) => text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const num = (v) => (v === '' || v == null ? undefined : Number(v));

export function toForm(p = {}) {
  return {
    name: p.name || '',
    city: p.city || '',
    slug: p.slug || '',
    sku: p.sku || '',
    type: p.type || 'pen',
    category: p.category || '',
    price: paiseToRupees(p.pricePaise),
    status: p.status || (p.published === false ? 'draft' : p.slug ? 'published' : 'draft'),
    comingSoon: !!p.comingSoon,
    preOrder: !!p.preOrder?.enabled,
    availableOn: dateInput(p.preOrder?.availableOn),
    trackStock: !!p.trackStock,
    stock: String(p.stock ?? ''),
    lowStockAt: String(p.lowStockAt ?? 5),
    reviewsEnabled: p.reviewsEnabled !== false,
    images: { main: '', pdp: '', cover: '', map: '', ...p.images },
    nibs: (p.nibs || []).map(({ code, label }) => ({ code: code || '', label: label || '' })),
    tagline: p.tagline || '',
    shortDescription: p.shortDescription || '',
    story: paragraphs(p.story),
    details: paragraphs(p.details),
    cardCta: p.cardCta || '',
    ink: p.ink || '#2C45C4',
    inkForeground: p.inkForeground || '',
    key: p.key || '',
    order: String(p.order ?? 0),
    model3d: p.model3d || '',
    weightGrams: String(p.weightGrams ?? ''),
    l: String(p.dimensionsCm?.l ?? ''),
    w: String(p.dimensionsCm?.w ?? ''),
    h: String(p.dimensionsCm?.h ?? ''),
  };
}

/**
 * Returns { errors } when something needs fixing, otherwise { body } ready to send.
 * `before` is the form as it was loaded (nothing for a new product). Stock is only sent when it was
 * changed here, so saving a text does not put back pens that sold in the meantime.
 */
export function toProduct(f, before) {
  const errors = {};
  if (!f.name.trim()) errors.name = 'Give the product a name';
  if (!f.sku.trim()) errors.sku = 'Give it a short product code, for example BK-KYO';
  const pricePaise = rupeesToPaise(f.price);
  if (pricePaise == null) errors.price = 'Type the price in rupees, for example 3753 or 3753.50';
  const whole = (key, message) => f[key] !== '' && !/^\d+$/.test(f[key].trim()) && (errors[key] = message);
  if (f.trackStock && !/^\d+$/.test(f.stock.trim())) errors.stock = 'Type how many you have, for example 12';
  whole('lowStockAt', 'Use a whole number');
  whole('order', 'Use a whole number');
  if (f.weightGrams !== '' && !(Number(f.weightGrams) >= 0)) errors.weightGrams = 'Use a number of grams';
  if (f.nibs.some((n) => !n.code.trim() !== !n.label.trim())) errors.nibs = 'Each nib needs both a short code and a name';
  if (Object.keys(errors).length) return { errors };

  const name = f.name.trim();
  const city = f.city.trim() || name.replace(/^Beaklet\s+/i, '');
  const sizes = { l: num(f.l), w: num(f.w), h: num(f.h) };
  return {
    body: {
      name,
      city,
      slug: slugify(f.slug || name),
      key: f.key.trim() || slugify(city),
      sku: f.sku.trim(),
      type: f.type,
      category: f.category.trim(),
      pricePaise,
      status: f.status,
      comingSoon: f.comingSoon,
      preOrder: { enabled: f.preOrder, availableOn: f.preOrder && f.availableOn ? f.availableOn : null },
      trackStock: f.trackStock,
      ...(!before && { stock: num(f.stock) ?? 0 }),
      ...(before && f.stock !== before.stock && { stock: num(f.stock) ?? 0, stockWas: Number(before.stock || 0) }),
      lowStockAt: num(f.lowStockAt) ?? 5,
      reviewsEnabled: f.reviewsEnabled,
      images: f.images,
      nibs: f.nibs.filter((n) => n.code.trim()).map((n) => ({ code: n.code.trim(), label: n.label.trim() })),
      tagline: f.tagline.trim(),
      shortDescription: f.shortDescription.trim(),
      story: toList(f.story),
      details: toList(f.details),
      cardCta: f.cardCta.trim(),
      ink: f.ink.trim(),
      inkForeground: f.inkForeground.trim(),
      order: num(f.order) ?? 0,
      model3d: f.model3d.trim(),
      weightGrams: num(f.weightGrams) ?? '',
      dimensionsCm: sizes,
    },
  };
}
