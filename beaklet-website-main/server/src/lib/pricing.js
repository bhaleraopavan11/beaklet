import { Product } from '../models/Product.js';
import { HttpError } from './http.js';

export const GIFT_WRAP_PAISE = 10000; // ₹100 wrapping and card, per pen
export const MAX_QTY = 500;
export const BOX_MIN = 2;
export const BOX_MAX = 6;
export const GST_PERCENT = 18;
export const HOME_STATE = 'Maharashtra'; // the seller's state: decides CGST+SGST versus IGST

/**
 * GST is already inside the prices, so it is worked out of the final total.
 * CGST and SGST are the same tax cut in two, so both halves are always the same amount.
 */
export function splitTax(totalPaise, state) {
  const tax = totalPaise - Math.round((totalPaise * 100) / (100 + GST_PERCENT));
  if ((state || HOME_STATE) !== HOME_STATE) return { cgstPaise: 0, sgstPaise: 0, igstPaise: tax };
  const half = Math.round((totalPaise * GST_PERCENT) / 2 / (100 + GST_PERCENT));
  return { cgstPaise: half, sgstPaise: half, igstPaise: 0 };
}

/** The id the browser gave a gift box. Carts saved before boxes had ids send none: together they are one box. */
function readBoxId(value) {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(value)) throw new HttpError(400, 'Your gift box could not be read.');
  return value;
}

/** Every box on its own: 2 to 6 pens, and at most one of each pen. */
function checkBoxes(lines) {
  const boxes = new Map(); // boxId -> its lines
  for (const l of lines.filter((l) => l.inGiftBox)) boxes.set(l.boxId || '', [...(boxes.get(l.boxId || '') || []), l]);
  for (const box of boxes.values()) {
    const pens = box.reduce((n, l) => n + l.quantity, 0);
    if (pens < BOX_MIN || pens > BOX_MAX) throw new HttpError(400, `A gift box holds ${BOX_MIN} to ${BOX_MAX} pens.`);
    if (new Set(box.map((l) => l.slug)).size < pens) throw new HttpError(400, 'A gift box holds only one of each pen.');
  }
}

/**
 * Turn the cart the browser sent into trusted order lines.
 * The browser only tells us WHAT it wants (slug, nib, quantity, gift options);
 * every price comes from the database, never from the request.
 */
export async function priceCart(items, { held = new Map() } = {}) {
  if (!Array.isArray(items) || items.length === 0) throw new HttpError(400, 'Your cart is empty.');
  if (items.length > 50) throw new HttpError(400, 'Too many items.');
  if (items.some((i) => !i || typeof i !== 'object')) throw new HttpError(400, 'Your cart could not be read.');

  const slugs = [...new Set(items.map((i) => String(i.slug || '')))];
  const products = await Product.find({ slug: { $in: slugs }, status: 'published', type: { $ne: 'giftbox' } });
  const bySlug = new Map(products.map((p) => [p.slug, p]));

  let subtotalPaise = 0;
  let giftWrapPaise = 0;
  const wanted = new Map(); // quantity per product across all lines, for the stock check
  const lines = items.map((item) => {
    const product = bySlug.get(String(item.slug));
    if (!product) throw new HttpError(400, `"${String(item.slug).slice(0, 80)}" is not available.`);
    if (product.comingSoon) throw new HttpError(400, `${product.name} is not on sale yet.`);
    const quantity = Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY) {
      throw new HttpError(400, `Quantity for ${product.name} is not valid.`);
    }
    wanted.set(product.slug, (wanted.get(product.slug) || 0) + quantity);
    // `held`: pens kept by the customer's own unpaid order, which the new order will take over.
    const stock = product.stock + (held.get(String(product._id)) || 0);
    if (!product.inStock || (product.trackStock && stock < wanted.get(product.slug))) {
      const left = product.inStock ? Math.max(0, stock) : 0;
      throw new HttpError(409, left ? `Only ${left} of ${product.name} left.` : `${product.name} is out of stock.`);
    }
    let nib;
    if (item.nib) {
      nib = product.nibs.find((n) => n.code === item.nib);
      if (!nib) throw new HttpError(400, `Please choose a nib for ${product.name}.`);
    } else {
      nib = product.nibs[0];
    }
    const giftWrap = Boolean(item.giftWrap);
    const inGiftBox = Boolean(item.inGiftBox) && product.type === 'pen';
    subtotalPaise += product.pricePaise * quantity;
    if (giftWrap) giftWrapPaise += GIFT_WRAP_PAISE * quantity;
    return {
      product: product._id,
      slug: product.slug,
      name: product.name,
      sku: product.sku,
      nib: nib ? nib.code : undefined,
      quantity,
      unitPricePaise: product.pricePaise,
      giftWrap,
      giftNote: giftWrap || inGiftBox ? String(item.giftNote || '').slice(0, 200) || undefined : undefined,
      inGiftBox,
      boxId: (inGiftBox && readBoxId(item.boxId)) || undefined,
      preOrder: Boolean(product.preOrder?.enabled),
    };
  });

  checkBoxes(lines);
  return { lines, subtotalPaise, giftWrapPaise, isPreOrder: lines.some((l) => l.preOrder) };
}

/** All the money figures for an order. The discount comes off the products, never off gift wrapping. */
export function totals({ subtotalPaise, giftWrapPaise }, coupon, state) {
  const discountPaise = coupon ? Math.min(subtotalPaise, Math.round((subtotalPaise * coupon.percent) / 100)) : 0;
  const shippingPaise = 0; // shipping is free across India
  const totalPaise = subtotalPaise - discountPaise + giftWrapPaise + shippingPaise;
  return { subtotalPaise, giftWrapPaise, discountPaise, shippingPaise, totalPaise, tax: splitTax(totalPaise, state) };
}
