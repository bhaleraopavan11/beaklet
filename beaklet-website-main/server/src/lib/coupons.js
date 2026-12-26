// "Once per customer": a customer is their account AND their billing email, so changing only one is not enough.
import { Coupon, CouponClaim } from '../models/Coupon.js';
import { HttpError } from './http.js';

const refuse = (message) => new HttpError(400, message, { couponCode: message });
const USED = 'You have already used this coupon.';

/** Look a code up and check it can be used at all. Throws a message the customer can read. */
export async function findCoupon(code) {
  const wanted = String(code || '').trim().toUpperCase().slice(0, 40);
  const coupon = await Coupon.findOne({ code: wanted });
  if (!coupon || !coupon.active) throw refuse(`Coupon "${wanted}" does not exist.`);
  if (coupon.expiresAt && coupon.expiresAt < new Date()) throw refuse('This coupon has expired.');
  return coupon;
}

const slotPrefixes = (coupon, { email, user }) => {
  const scope = coupon.group || coupon.code;
  const who = new Set([email, user?.email].filter(Boolean).map((e) => `email:${String(e).toLowerCase()}`));
  if (user) who.add(`user:${user._id || user.id}`);
  return [...who].map((w) => `${scope}|${w}`);
};
const slots = (prefix, coupon) => Array.from({ length: coupon.perCustomer || 1 }, (_, n) => `${prefix}|${n}`);

/** Read-only check used by the cart quote. `exceptOrder` is the customer's own order that is about to be replaced. */
export async function assertUnused(coupon, who, exceptOrder) {
  for (const prefix of slotPrefixes(coupon, who)) {
    const keys = slots(prefix, coupon);
    if ((await CouponClaim.countDocuments({ key: { $in: keys }, ...(exceptOrder && { order: { $ne: exceptOrder } }) })) >= keys.length) throw refuse(USED);
  }
}

/** Take a free slot. Returns the new claim's id, null if this order already holds one, or false if all are taken. */
async function claimOne(prefix, coupon, orderId) {
  for (const key of slots(prefix, coupon)) {
    try {
      return (await CouponClaim.create({ key, order: orderId, coupon: coupon._id }))._id;
    } catch (err) {
      if (err.code !== 11000) throw err; // 11000 = slot already taken
      if (await CouponClaim.exists({ key, order: orderId })) return null;
    }
  }
  return false;
}

/** Reserve the coupon for this order. The unique index decides who wins a race. */
export async function claimCoupon(coupon, who, orderId) {
  await CouponClaim.init(); // make sure the unique index exists before relying on it
  const mine = [];
  for (const prefix of slotPrefixes(coupon, who)) {
    const id = await claimOne(prefix, coupon, orderId);
    if (id === false) {
      await CouponClaim.deleteMany({ _id: { $in: mine } });
      throw refuse(USED);
    }
    if (id) mine.push(id);
  }
  if (mine.length) await Coupon.updateOne({ _id: coupon._id }, { $inc: { usedCount: 1 } });
}

/** Give the coupon back when an order is cancelled, fails or expires. */
export async function releaseCoupon(orderId) {
  const claim = await CouponClaim.findOne({ order: orderId }).lean();
  if (!claim) return;
  const { deletedCount } = await CouponClaim.deleteMany({ order: orderId });
  if (deletedCount) await Coupon.updateOne({ _id: claim.coupon, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } });
}
