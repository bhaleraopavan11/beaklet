// One gentle email about an hour after someone leaves the checkout without ordering.
import { publicUrl, sendEmail } from '../emails/index.js';
import { AbandonedCart } from '../models/AbandonedCart.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { hashToken, newToken } from './auth.js';
import { getSettings } from './settings.js';

const MINUTE = 60 * 1000;

// If the settings cannot be read, send nothing.
const remindersOn = () =>
  getSettings()
    .then((s) => s.cartReminders === true)
    .catch(() => false);

/** Send every reminder that is due. Returns how many went out. */
export async function sendDueReminders(now = new Date(), { enabled } = {}) {
  if (!(enabled ?? (await remindersOn()))) return 0;
  const due = await AbandonedCart.find({
    unsubscribed: false,
    reminderSentAt: null,
    // Older than a day is stale (for example reminders were only just switched on).
    capturedAt: { $lte: new Date(now - 60 * MINUTE), $gte: new Date(now - 24 * 60 * MINUTE) },
    'items.0': { $exists: true },
  }).limit(50);

  let sent = 0;
  for (const cart of due) {
    // They ordered after all (a little slack: the checkout may save the cart just after ordering).
    const ordered = await Order.exists({ 'customer.email': cart.email, createdAt: { $gte: new Date(cart.capturedAt - 10 * MINUTE) } });
    // Name only products we really sell: the address and the cart were typed by someone we do not know.
    const products = await Product.find({ slug: { $in: cart.items.map((i) => i.slug) }, status: 'published' }).lean();
    const names = new Map(products.map((p) => [p.slug, p.name]));
    const items = cart.items.filter((i) => names.has(i.slug)).map((i) => ({ slug: i.slug, name: names.get(i.slug), quantity: i.quantity }));
    const skip = ordered || !items.length;
    const restoreToken = newToken();
    // Claiming the record first means two servers can never send the same reminder twice.
    const claimed = await AbandonedCart.findOneAndUpdate(
      { _id: cart._id, reminderSentAt: null, unsubscribed: false },
      skip ? { items: [] } : { reminderSentAt: now, restoreTokenHash: hashToken(restoreToken) }
    );
    if (!claimed || skip) continue;
    await sendEmail('cart_reminder', {
      to: cart.email,
      data: {
        items,
        restoreUrl: `${publicUrl()}/cart/restore/${restoreToken}`,
        unsubscribeUrl: `${publicUrl()}/api/carts/unsubscribe/${cart.unsubscribeToken}`,
      },
    });
    sent += 1;
  }
  return sent;
}

/** Check every few minutes while the server runs. Returns a function that stops the timer. */
export function startCartReminders(every = 5 * MINUTE) {
  const timer = setInterval(() => sendDueReminders().catch((err) => console.error(`[carts] ${err.message}`)), every);
  timer.unref(); // never keeps the process alive on its own
  return () => clearInterval(timer);
}
