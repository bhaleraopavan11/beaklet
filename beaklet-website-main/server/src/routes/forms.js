import { Router } from 'express';
import { sendEmail } from '../emails/index.js';
import { HttpError, isEmail, str, wrap } from '../lib/http.js';
import { imageUpload, saveImages } from '../lib/uploads.js';
import { Message, Subscriber } from '../models/Forms.js';
import { Order } from '../models/Order.js';

const router = Router();
const MAX_RETURNS_WITH_PHOTOS = 5; // per order

/** The order a return is about, found by its number AND the email used for it. */
async function orderFor({ orderNumber, email }) {
  const typed = orderNumber.replace(/^#/, '').trim().toUpperCase();
  const number = /^\d+$/.test(typed) ? { $in: [typed, `BK-${typed}`] } : typed;
  return Order.findOne({ number, 'customer.email': email }).select('number').lean();
}

// A hidden field real people never fill in. Bots do; we pretend it worked and store nothing.
const isBot = (body) => Boolean(body && body.website);

// POST /api/subscribe   { email, list: "newsletter" | "launch" }
router.post(
  '/subscribe',
  wrap(async (req, res) => {
    if (isBot(req.body)) return res.json({ ok: true });
    const email = str(req.body?.email, 200).toLowerCase();
    const list = req.body?.list === 'launch' ? 'launch' : 'newsletter';
    if (!isEmail(email)) throw new HttpError(400, 'Please enter a valid email address.');
    await Subscriber.updateOne({ email, list }, { $setOnInsert: { email, list } }, { upsert: true });
    res.json({ ok: true });
  })
);

// POST /api/messages   contact: JSON { kind, name, email, phone, orderNumber, topic, message }
//                      return:  multipart, the same plus product, reason and up to 4 "photos"
router.post(
  '/messages',
  imageUpload('photos', 4),
  wrap(async (req, res) => {
    const body = req.body || {};
    if (isBot(body)) return res.json({ ok: true });
    const kind = body.kind === 'return' ? 'return' : 'contact';
    const doc = {
      kind,
      name: str(body.name, 120),
      email: str(body.email, 200).toLowerCase(),
      phone: str(body.phone, 40),
      orderNumber: str(body.orderNumber, 60),
      subject: str(body.topic, 200) || str(body.subject, 200),
      message: str(body.message, 5000),
      ...(kind === 'return' && { product: str(body.product, 120), reason: str(body.reason, 200) }),
    };
    const problems = {};
    if (!doc.name) problems.name = 'Please enter your name.';
    if (!isEmail(doc.email)) problems.email = 'Please enter a valid email address.';
    // A return with a chosen reason says enough without extra text.
    if (!doc.message && !(kind === 'return' && doc.reason)) problems.message = 'Please write a message.';
    if (kind === 'return' && !doc.orderNumber) problems.orderNumber = 'Please enter your order number.';
    if (Object.keys(problems).length) throw new HttpError(400, 'Please check the highlighted fields.', problems);

    if (kind === 'return' && req.files?.length) {
      // Photos fill the disk, so they are kept only for a real order. Without photos the request always comes through.
      const order = await orderFor(doc);
      if (!order) {
        const message = 'We could not find this order with that email address. Please check both, or send the request without photos.';
        throw new HttpError(400, message, { orderNumber: message });
      }
      doc.orderNumber = order.number;
      if ((await Message.countDocuments({ orderNumber: order.number, 'photos.0': { $exists: true } })) >= MAX_RETURNS_WITH_PHOTOS) {
        throw new HttpError(400, 'We already have photos for this order. Please send the request without photos.');
      }
      doc.photos = await saveImages(req.files, 'returns');
    }
    await Message.create(doc);
    sendEmail(`${kind}_shop`, { data: { ...doc, photoCount: doc.photos?.length || 0 } }); // not awaited
    res.status(201).json({ ok: true });
  })
);

export default router;
