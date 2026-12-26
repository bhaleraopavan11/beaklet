// Money going back. An online refund is written down BEFORE Razorpay is asked, as "unconfirmed":
// if the reply is lost or the server dies, the amount stays reserved and cannot be sent twice.
import mongoose from 'mongoose';
import { Order } from '../models/Order.js';
import { releaseCoupon } from './coupons.js';
import { HttpError } from './http.js';
import { reclaim } from './orderService.js';
import { adminOrder, mailCustomer, mailShop } from './orderViews.js';
import { listRefunds, refundPayment } from './razorpay.js';
import { returnStock } from './stock.js';

const rupees = (paise) => `Rs. ${(paise / 100).toFixed(2)}`;
const REPEAT_WINDOW_MS = 30 * 1000;
const LOOKUP_WAIT_MS = 5 * 60 * 1000; // how long Razorpay may take to show a refund it has received
const note = (text, author = 'system') => ({ text, author, emailedCustomer: false, at: new Date() });

/** Only Razorpay's own payment ids can be refunded through Razorpay. Anything else is paid back by hand. */
const paidOnline = (order) => order.paymentMethod === 'razorpay' && /^pay_/.test(order.payment?.providerPaymentId || '');

/** Once everything has been paid back, the order is "refunded". Goods never sent go back on the shelf. */
async function closeIfFullyRefunded(id) {
  const before = await Order.findOneAndUpdate(
    { _id: id, status: { $ne: 'refunded' }, 'refunds.unconfirmed': { $ne: true }, $expr: { $gte: ['$refundedPaise', '$totalPaise'] } },
    [{ $set: { refundedFrom: '$status', status: 'refunded', stockTaken: false } }],
    { updatePipeline: true, returnDocument: 'before' }
  );
  if (!before || before.status === 'completed' || before.shipment?.shippedAt) return;
  if (before.stockTaken) await returnStock(before.stockHeld);
  await releaseCoupon(before._id);
}

/** A refund is now certain. Only the first caller (our reply, the webhook or "check") gets to announce it. */
async function confirm(orderId, entry, providerRefundId) {
  const how = providerRefundId ? 'through Razorpay' : 'recorded by hand (pay the customer yourself)';
  const { modifiedCount } = await Order.updateOne(
    // For a refund by hand there is no id to wait for, and it is only ever confirmed once.
    { _id: orderId, ...(providerRefundId && { refunds: { $elemMatch: { _id: entry._id, providerRefundId: null } } }) },
    {
      ...(providerRefundId && { $set: { 'refunds.$.providerRefundId': providerRefundId }, $unset: { 'refunds.$.unconfirmed': 1 } }),
      $push: { notes: note(`Refund of ${rupees(entry.amountPaise)} ${how}.`, entry.by) },
    }
  );
  if (!modifiedCount) return;
  await closeIfFullyRefunded(orderId);
  void mailCustomer('order_refunded', await Order.findById(orderId));
}

/** Take a refund that certainly did not happen off the order again. */
const release = (orderId, entry, text) =>
  Order.updateOne(
    { _id: orderId, 'refunds._id': entry._id },
    { $inc: { refundedPaise: -entry.amountPaise }, $pull: { refunds: { _id: entry._id } }, ...(text && { $push: { notes: note(text) } }) }
  );

/**
 * Refund part or all of an order. The amount is reserved on the order first, in one conditional update,
 * so two clicks (or two admins) can never pay back more than was paid.
 */
export async function refundOrder(order, { amountPaise, reason, by }) {
  if (!Number.isInteger(amountPaise) || amountPaise < 1) throw new HttpError(400, 'Enter an amount to refund.');
  if (!order.payment?.paidAt) throw new HttpError(400, 'Nothing has been paid on this order, so there is nothing to refund.');

  const online = paidOnline(order);
  const entry = { _id: new mongoose.Types.ObjectId(), amountPaise, reason, by, at: new Date(), ...(online && { unconfirmed: true }) };
  const reserved = await Order.findOneAndUpdate(
    {
      _id: order._id,
      $expr: { $lte: [{ $add: ['$refundedPaise', amountPaise] }, '$totalPaise'] },
      // Not the same amount again while one is unconfirmed, or within seconds (a double click).
      refunds: { $not: { $elemMatch: { amountPaise, $or: [{ unconfirmed: true }, { at: { $gt: new Date(Date.now() - REPEAT_WINDOW_MS) } }] } } },
    },
    { $inc: { refundedPaise: amountPaise }, $push: { refunds: entry } },
    { returnDocument: 'after' }
  );
  if (!reserved) {
    const fresh = await Order.findById(order._id);
    const left = fresh.totalPaise - fresh.refundedPaise;
    if (fresh.refunds.some((r) => r.unconfirmed && r.amountPaise === amountPaise)) {
      throw new HttpError(409, `A refund of ${rupees(amountPaise)} is not confirmed yet. Press "Check with Razorpay" first.`);
    }
    throw new HttpError(409, amountPaise > left ? `Only ${rupees(left)} can still be refunded.` : 'That refund was just made. Wait a moment before repeating it.');
  }

  if (!online) {
    await confirm(order._id, entry);
  } else {
    let refund;
    try {
      refund = await refundPayment(order.payment.providerPaymentId, amountPaise, String(entry._id));
    } catch (err) {
      if (err.definite) {
        await release(order._id, entry);
        throw err;
      }
      throw new HttpError(502, 'We could not tell whether the refund went through. Do not send it again: press "Check with Razorpay".');
    }
    if (refund.status === 'failed') {
      await release(order._id, entry);
      throw new HttpError(502, 'Razorpay could not make this refund.');
    }
    await confirm(order._id, entry, refund.id);
  }
  return Order.findById(order._id);
}

/** Admin action: ask Razorpay what became of a refund we never got a clear answer for. */
export async function checkRefund(order, refundId) {
  const entry = order.refunds.find((r) => String(r._id) === refundId && r.unconfirmed);
  if (!entry) throw new HttpError(404, 'That refund is already settled.');
  const found = (await listRefunds(order.payment.providerPaymentId)).find((r) => r.notes?.ref === refundId);
  if (found && found.status !== 'failed') {
    await confirm(order._id, entry, found.id);
  } else if (found || Date.now() - entry.at > LOOKUP_WAIT_MS) {
    await release(order._id, entry, `Razorpay did not make the refund of ${rupees(entry.amountPaise)}. You can try again.`);
  } else {
    throw new HttpError(409, 'Razorpay does not show this refund yet. Check again in a few minutes.');
  }
  return Order.findById(order._id);
}

const findPaid = (paymentId) => Order.findOne({ 'payment.providerPaymentId': String(paymentId) });
const entryFor = (order, id, notes) =>
  order.refunds.find((r) => r.providerRefundId === id) || order.refunds.find((r) => String(r._id) === String(notes?.ref || ''));

/** Webhook "refund.processed": also covers refunds made inside the Razorpay dashboard. */
export async function recordProviderRefund({ id, payment_id: paymentId, amount, notes }) {
  const order = await findPaid(paymentId);
  if (!order || !id || !Number.isInteger(amount) || amount < 1) return;
  if (order.failedRefundIds?.includes(id)) return; // Razorpay's events can arrive out of order

  const ours = entryFor(order, id, notes);
  if (ours && (ours.providerRefundId || id) === id) {
    if (!ours.providerRefundId) await confirm(order._id, ours, id);
    return;
  }
  const entry = { amountPaise: amount, reason: 'Refunded in Razorpay', providerRefundId: id, by: 'razorpay', at: new Date() };
  const added = await Order.updateOne(
    { _id: order._id, 'refunds.providerRefundId': { $ne: id }, failedRefundIds: { $ne: id } },
    { $inc: { refundedPaise: amount }, $push: { refunds: entry } }
  );
  if (!added.modifiedCount) return;
  await closeIfFullyRefunded(order._id);
  void mailCustomer('order_refunded', await Order.findById(order._id));
}

/** An order that was "refunded" but whose money did not actually leave goes back to where it was. */
async function reopen(orderId) {
  const order = await Order.findOneAndUpdate(
    { _id: orderId, status: 'refunded', $expr: { $lt: ['$refundedPaise', '$totalPaise'] } },
    [{ $set: { status: { $ifNull: ['$refundedFrom', 'on_hold'] } } }],
    { updatePipeline: true, returnDocument: 'after' }
  );
  // Closing it had put unsent goods back on the shelf, so take them again.
  if (!order || ['completed', 'cancelled'].includes(order.status) || order.shipment?.shippedAt) return;
  const { held, problems } = await reclaim(order);
  await Order.updateOne(
    { _id: orderId },
    {
      $set: { stockTaken: held.length > 0, stockHeld: held, ...(problems.length && { status: 'on_hold' }) },
      ...(problems.length && { $push: { notes: note(`The failed refund reopened this order, but ${problems.join(' and ')}.`) } }),
    }
  );
}

/** Webhook "refund.failed": the money did not reach the customer, so it has not been refunded. */
export async function failProviderRefund({ id, payment_id: paymentId, amount, notes }) {
  const order = await findPaid(paymentId);
  if (!order || !id) return;
  const entry = entryFor(order, id, notes);
  const paise = entry?.amountPaise || amount;
  const { modifiedCount } = await Order.updateOne(
    { _id: order._id, failedRefundIds: { $ne: id }, ...(entry && { 'refunds._id': entry._id }) },
    {
      $addToSet: { failedRefundIds: id },
      $push: { notes: note(`A refund of ${rupees(paise)} failed at Razorpay (${String(id).slice(0, 60)}). The customer has NOT been paid back.`) },
      ...(entry && { $inc: { refundedPaise: -entry.amountPaise }, $pull: { refunds: { _id: entry._id } } }),
    }
  );
  if (!modifiedCount) return;
  await reopen(order._id);
  await mailShop('order_failed_shop', { order: adminOrder(await Order.findById(order._id)), refundFailedPaise: paise });
}
