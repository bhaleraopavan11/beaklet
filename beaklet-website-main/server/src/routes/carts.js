// Abandoned-cart capture, the "return to your cart" link and unsubscribe.
import { Router } from 'express';
import { hashToken, newToken } from '../lib/auth.js';
import { HttpError, isEmail, str, wrap } from '../lib/http.js';
import { AbandonedCart } from '../models/AbandonedCart.js';
import { Product } from '../models/Product.js';

const router = Router();
const DAY = 24 * 60 * 60 * 1000;

/**
 * Keep only the choices a cart is made of. Prices are never stored: they are worked out again later.
 * Only products on sale are kept, because this ends up in an email to an address nobody has proven yet.
 */
async function cleanItems(items) {
  if (!Array.isArray(items)) return [];
  const clean = items.slice(0, 50).flatMap((i) => {
    const slug = str(i?.slug, 100);
    const quantity = Number.parseInt(i?.quantity, 10);
    if (!slug || !(quantity >= 1 && quantity <= 500)) return [];
    const boxId = /^[A-Za-z0-9_-]{1,40}$/.test(str(i.boxId, 41)) ? i.boxId : undefined; // keeps two gift boxes apart
    return [{ slug, quantity, nib: str(i.nib, 10), giftWrap: Boolean(i.giftWrap), giftNote: str(i.giftNote, 200), inGiftBox: Boolean(i.inGiftBox), boxId }];
  });
  const known = new Set(await Product.distinct('slug', { slug: { $in: clean.map((i) => i.slug) }, status: 'published' }));
  return clean.filter((i) => known.has(i.slug));
}

router.post(
  '/capture',
  wrap(async (req, res) => {
    const email = str(req.body?.email, 200).toLowerCase();
    if (!isEmail(email)) throw new HttpError(400, 'Please enter a valid email address.');
    const items = await cleanItems(req.body.items);
    const now = new Date();
    if (!items.length) {
      await AbandonedCart.updateOne({ email }, { items: [] }); // the cart was emptied
      return res.json({ ok: true });
    }
    await AbandonedCart.updateOne(
      { email },
      {
        $set: { items, couponCode: str(req.body.couponCode, 40).toUpperCase(), capturedAt: now },
        $setOnInsert: { unsubscribeToken: newToken() },
      },
      { upsert: true }
    );
    // A new reminder is allowed only a day after the last one, however often the checkout is visited.
    await AbandonedCart.updateOne({ email, reminderSentAt: { $lt: new Date(now - DAY) } }, { reminderSentAt: null });
    res.json({ ok: true });
  })
);

router.get(
  '/restore/:token',
  wrap(async (req, res) => {
    const cart = await AbandonedCart.findOne({ restoreTokenHash: hashToken(req.params.token) }).lean();
    if (!cart?.items.length) throw new HttpError(404, 'This cart is no longer saved.');
    res.set('Cache-Control', 'no-store');
    res.json({ items: cart.items, ...(cart.couponCode && { couponCode: cart.couponCode }) });
  })
);

// Opened straight from the email, so it answers with a page rather than JSON.
router.get(
  '/unsubscribe/:token',
  wrap(async (req, res) => {
    const cart = await AbandonedCart.findOneAndUpdate({ unsubscribeToken: String(req.params.token) }, { unsubscribed: true });
    const message = cart ? 'You are unsubscribed. We will not send cart reminders to this address again.' : 'This unsubscribe link is not valid.';
    res
      .status(cart ? 200 : 404)
      .set('Cache-Control', 'no-store')
      .type('html')
      .send(
        `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Beaklet</title>` +
          `<body style="margin:0;background:#F9F7F3;font-family:Georgia,serif;text-align:center;padding:80px 20px">` +
          `<h1 style="color:#2C45C4">Beaklet</h1><p>${message}</p><p><a href="/" style="color:#2C45C4">Back to the shop</a></p></body></html>`
      );
  })
);

export default router;
