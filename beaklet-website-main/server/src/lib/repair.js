// Tidies up after a crash or restart in the middle of a request. Run by the timed job.
// Everything here is safe to run again and again, and leaves anything recent alone (it may be in progress).
import { CouponClaim } from '../models/Coupon.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { releaseCoupon } from './coupons.js';
import { announce, ensureInvoiceNumber } from './orderService.js';
import { forgetStock, returnStock } from './stock.js';

const SETTLED_MS = 10 * 60 * 1000;

/** Stock that was taken for an order which was never saved, or which no longer holds it. */
async function repairStock(cutoff) {
  const products = await Product.find({ 'holds.at': { $lt: cutoff } }, { holds: 1 }).select('+holds').lean();
  for (const product of products) {
    for (const h of product.holds.filter((x) => x.at < cutoff)) {
      const order = await Order.findById(h.order, { status: 1, stockTaken: 1, stockHeld: 1, shipment: 1 }).lean();
      const held = [{ product: product._id, quantity: h.quantity, hold: h._id }];
      if (order && (order.status === 'completed' || order.shipment?.shippedAt)) await forgetStock(held);
      else if (!order?.stockTaken || !order.stockHeld.some((s) => String(s.hold) === String(h._id))) await returnStock(held);
    }
  }
}

/** Coupons reserved by an order that was never saved, or that has since been closed. */
async function repairCoupons(cutoff) {
  for (const orderId of await CouponClaim.distinct('order', { createdAt: { $lt: cutoff } })) {
    const order = await Order.findById(orderId, { status: 1, shipment: 1 }).lean();
    const unused = !order || ['cancelled', 'failed'].includes(order.status) || (order.status === 'refunded' && !order.shipment?.shippedAt);
    if (unused) await releaseCoupon(orderId);
  }
}

/** Confirmed orders that never got their invoice number or emails. */
async function repairConfirmed(cutoff) {
  const orders = await Order.find({
    wpId: null,
    updatedAt: { $lt: cutoff },
    $and: [
      { $or: [{ announcedAt: null }, { invoiceNumber: null }] },
      { $or: [{ status: { $in: ['processing', 'pre_ordered'] } }, { status: 'on_hold', 'payment.paidAt': { $ne: null } }] },
    ],
  }).limit(200);
  for (const order of orders) await announce(await ensureInvoiceNumber(order));
}

export async function repairOrders(now = Date.now()) {
  const cutoff = new Date(now - SETTLED_MS);
  await repairStock(cutoff);
  await repairCoupons(cutoff);
  await repairConfirmed(cutoff);
}
