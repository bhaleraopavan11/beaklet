// "Once per customer" must also count what people used on the old shop.
import { Coupon, CouponClaim } from '../models/Coupon.js';
import { Order } from '../models/Order.js';

// Statuses where the discount was really given. Unpaid, cancelled and failed orders do not use it up.
const USED = ['processing', 'completed', 'on_hold', 'pre_ordered', 'refunded'];

export async function importCouponUse(orders, { write, count }) {
  const coupons = new Map((await Coupon.find().lean()).map((c) => [c.code, c]));
  const touched = new Set();
  await CouponClaim.init();

  for (const order of orders) {
    if (!order.coupon?.code || !USED.includes(order.status)) continue;
    const coupon = coupons.get(order.coupon.code);
    if (!coupon) {
      count('couponUse', 'skipped: that coupon does not exist here');
      continue;
    }
    count('couponUse', 'orders counted');
    if (!write) continue;
    // The same keys lib/coupons.js checks at checkout: "COUPON-or-group|who|slot".
    const who = [`email:${order.customer.email}`, order.user && `user:${order.user}`].filter(Boolean);
    for (const w of who) {
      await CouponClaim.updateOne(
        { key: `${coupon.group || coupon.code}|${w}|0` },
        { $setOnInsert: { order: order._id, coupon: coupon._id } },
        { upsert: true }
      );
    }
    touched.add(coupon.code);
  }

  // Counted from the orders themselves, so a second run cannot add the same use twice.
  for (const code of touched) {
    const usedCount = await Order.countDocuments({ 'coupon.code': code, status: { $in: USED } });
    await Coupon.updateOne({ code }, { $set: { usedCount } });
  }
}
