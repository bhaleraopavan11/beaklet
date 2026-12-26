// Every change to an order's life: placed, paid, failed, expired, moved on by the shop.
// Each status change is one conditional update ("only if it is still X"), so a webhook, the browser,
// the expiry job and an admin acting at the same moment can never undo each other.
import mongoose from 'mongoose';
import { nextNumber } from '../models/Counter.js';
import { Order } from '../models/Order.js';
import { hashToken, inviteAccount, newToken } from './auth.js';
import { settlePayment } from './capture.js';
import { claimCoupon, findCoupon, releaseCoupon } from './coupons.js';
import { HttpError } from './http.js';
import { logger } from './logger.js';
import { mailCustomer, mailShop, mailShopAboutOrder } from './orderViews.js';
import { readCheckout } from './orderInput.js';
import { replacePrevious } from './previousOrder.js';
import { priceCart, totals } from './pricing.js';
import { createRazorpayOrder, listOrderPayments, razorpayKeyId, razorpayReady } from './razorpay.js';
import { repairOrders } from './repair.js';
import { getSettings } from './settings.js';
import { forgetStock, returnStock, takeStock } from './stock.js';

// Cash on delivery needs no payment, so without limits anyone could empty the shop with made-up orders.
export const MAX_COD_QUANTITY = 20;
export const MAX_OPEN_COD_ORDERS = 3; // per email or phone, created in the last 24 hours

const CONFIRMED = ['processing', 'pre_ordered', 'completed'];
const systemNote = (text) => ({ text, author: 'system', emailedCustomer: false, at: new Date() });
export const addNote = (id, text) => Order.updateOne({ _id: id }, { $push: { notes: systemNote(text) } });
const confirmedStatus = (order) => (order.isPreOrder ? 'pre_ordered' : 'processing');

/**
 * GST invoices need their own unbroken series. The number is the highest one so far plus one, written in
 * a single update and protected by a unique index: two orders cannot share it, and a crash cannot skip one.
 */
export async function ensureInvoiceNumber(order) {
  if (order.invoiceNumber) return order;
  await Order.init(); // the unique index must exist before relying on it
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const last = await Order.findOne({ invoiceSeq: { $type: 'number' } }, { invoiceSeq: 1 }).sort({ invoiceSeq: -1 }).lean();
    const invoiceSeq = (last?.invoiceSeq || 0) + 1;
    try {
      await Order.updateOne(
        { _id: order._id, invoiceNumber: null },
        { $set: { invoiceSeq, invoiceNumber: `BKL-${String(invoiceSeq).padStart(6, '0')}` } }
      );
      return Order.findById(order._id);
    } catch (err) {
      if (err.code !== 11000) throw err; // 11000 = another order took this number first
    }
  }
  throw new HttpError(409, 'Busy. Please try again.');
}

/** Send the "new order" emails, once. `announcedAt` lets the sweep find orders where a crash skipped this. */
export async function announce(order) {
  const { modifiedCount } = await Order.updateOne({ _id: order._id, announcedAt: null }, { $set: { announcedAt: new Date() } });
  if (!modifiedCount) return;
  void mailShopAboutOrder('order_new_shop', order);
  // An order on hold needs the shop to decide first, so the customer is not told it is being processed.
  if (CONFIRMED.includes(order.status)) void mailCustomer(order.isPreOrder ? 'order_preordered' : 'order_received', order);
}

const tooManyCod = () =>
  new HttpError(429, 'You already have several cash on delivery orders waiting. Please pay online, or write to us.', {
    paymentMethod: 'Too many open cash on delivery orders.',
  });

/** How many cash-on-delivery orders from this email, and from this phone, are waiting to be sent. */
async function openCodOrders({ email, phoneKey }) {
  const open = { paymentMethod: 'cod', status: { $in: ['processing', 'pre_ordered'] }, createdAt: { $gt: new Date(Date.now() - 24 * 60 * 60 * 1000) } };
  return Math.max(
    await Order.countDocuments({ ...open, 'customer.email': email }),
    await Order.countDocuments({ ...open, 'customer.phoneKey': phoneKey })
  );
}

/** Place an order from the checkout form. Returns what the browser needs next. */
export async function placeOrder(body, user) {
  const input = readCheckout(body);
  const settings = await getSettings();
  if (input.paymentMethod === 'cod' && !settings.codEnabled) {
    throw new HttpError(400, 'Cash on delivery is not available right now.');
  }
  if (input.paymentMethod === 'razorpay' && !razorpayReady()) {
    throw new HttpError(503, 'Online payment is not available yet. Please choose cash on delivery.');
  }

  // Give back the coupon and stock held by this customer's own unpaid order before pricing the new one.
  await replacePrevious(body.previous, user);
  const priced = await priceCart(body.items);
  const cod = input.paymentMethod === 'cod';
  if (cod && priced.lines.reduce((n, l) => n + l.quantity, 0) > MAX_COD_QUANTITY) {
    const message = `Cash on delivery is for up to ${MAX_COD_QUANTITY} items. Please pay online, or write to us if you need more.`;
    throw new HttpError(400, message, { paymentMethod: message });
  }
  if (cod && (await openCodOrders(input.customer)) >= MAX_OPEN_COD_ORDERS) throw tooManyCod();
  const coupon = input.couponCode ? await findCoupon(input.couponCode) : null;
  const money = totals(priced, coupon, input.shipping.state);
  const _id = new mongoose.Types.ObjectId();
  const token = newToken();
  // A 100% coupon can leave nothing to pay; the payment company cannot charge zero.
  const needsPayment = input.paymentMethod === 'razorpay' && money.totalPaise > 0;

  if (coupon) await claimCoupon(coupon, { email: input.customer.email, user }, _id);
  let stock = { held: [], low: [] };
  let order;
  try {
    stock = await takeStock(priced.lines, _id);
    const number = `BK-${1000 + (await nextNumber('order'))}`;
    const remote = needsPayment ? await createRazorpayOrder(money.totalPaise, number) : null;
    order = await Order.create({
      _id,
      number,
      user: user ? user._id || user.id : null,
      accessTokenHash: hashToken(token),
      ...input,
      ...money,
      lines: priced.lines,
      isPreOrder: priced.isPreOrder,
      coupon: coupon ? { code: coupon.code, percent: coupon.percent } : undefined,
      payment: remote ? { provider: 'razorpay', providerOrderId: remote.id } : undefined,
      status: needsPayment ? 'pending' : confirmedStatus(priced),
      stockTaken: stock.held.length > 0,
      stockHeld: stock.held,
    });
    // Counted again with this order saved: several sent at the same moment cannot all slip under the limit.
    if (cod && (await openCodOrders(input.customer)) > MAX_OPEN_COD_ORDERS) {
      await Order.deleteOne({ _id });
      throw tooManyCod();
    }
  } catch (err) {
    // The order was not saved: give everything back.
    await returnStock(stock.held);
    if (coupon) await releaseCoupon(_id);
    throw err;
  }

  for (const product of stock.low) void mailShop('low_stock_shop', { product });
  // Emails a "set your password" link. The order joins the account only once that link proves the address is theirs.
  if (body.createAccount === true && !user) {
    void inviteAccount(input.customer.email).catch((err) => console.error('[orders] account not created:', err.message));
  }
  if (!needsPayment) {
    order = await ensureInvoiceNumber(order);
    await announce(order);
  }
  return {
    order,
    accessToken: token,
    razorpay: needsPayment
      ? { keyId: razorpayKeyId(), orderId: order.payment.providerOrderId, amountPaise: order.totalPaise, currency: 'INR' }
      : undefined,
  };
}

/**
 * Move an order to "cancelled" or "failed" if it still matches `filter`, and give back stock and coupon.
 * The stock flag is cleared in the same update as the status, so it can only be returned once.
 */
export async function close(filter, set) {
  const before = await Order.findOneAndUpdate(filter, { $set: { ...set, stockTaken: false } }, { returnDocument: 'before' });
  if (!before) return null;
  if (before.stockTaken) await returnStock(before.stockHeld);
  await releaseCoupon(before._id);
  return Order.findById(before._id);
}

/** The bank said no. The customer may still retry, in which case markPaid brings the order back. */
export async function markFailed(orderId) {
  const order = await close({ _id: orderId, status: 'pending', 'payment.paidAt': null }, { status: 'failed' });
  if (order) void mailShopAboutOrder('order_failed_shop', order);
  return order;
}

const CHECK_LIMIT_MS = 24 * 60 * 60 * 1000;

/**
 * If the webhook and the browser both failed, Razorpay may hold money for an order we think is unpaid.
 * Asking first means a paid order is never cancelled and its stock sold again.
 */
async function paymentAtRazorpay(order) {
  if (!razorpayReady() || !order.payment?.providerOrderId) return undefined;
  const payments = await listOrderPayments(order.payment.providerOrderId);
  return payments.find((p) => ['captured', 'authorized'].includes(p.status));
}

/** Cancel online orders nobody paid for. Run on a timer from index.js. */
export async function expireUnpaidOrders(now = Date.now()) {
  const { unpaidMinutes } = await getSettings();
  const filter = {
    status: 'pending',
    paymentMethod: 'razorpay',
    'payment.paidAt': null,
    wpId: null, // imported orders are history, not live checkouts
    createdAt: { $lt: new Date(now - unpaidMinutes * 60 * 1000) },
  };
  let count = 0;
  for (const order of await Order.find(filter, { number: 1, payment: 1, totalPaise: 1, createdAt: 1 })) {
    let money;
    try {
      money = await paymentAtRazorpay(order);
    } catch (err) {
      // Cannot ask right now: try again next time, but never hold stock for more than a day.
      if (now - order.createdAt < CHECK_LIMIT_MS) continue;
      logger.warn('expiring an order that could not be checked with Razorpay', { order: order.number, error: err.message });
    }
    if (money) {
      // Money is there, so the order stays even if recording it fails this time.
      await settlePayment(order, money.id).catch((err) => logger.error('payment not recorded', { order: order.number, error: err }));
      continue;
    }
    const done = await close({ _id: order._id, ...filter }, { status: 'cancelled', cancelReason: 'unpaid' });
    if (done) {
      count += 1;
      await addNote(order._id, `Not paid within ${unpaidMinutes} minutes: cancelled and stock released.`);
    }
  }
  await repairOrders(now); // the same timed job tidies up after crashes
  return count;
}

/** For an order that had already been closed: take its stock and coupon again. Returns what went wrong, if anything. */
export async function reclaim(order) {
  const problems = [];
  let held = [];
  try {
    ({ held } = await takeStock(order.lines, order._id));
  } catch {
    problems.push('the stock is no longer available');
  }
  if (order.coupon?.code) {
    try {
      const coupon = await findCoupon(order.coupon.code);
      const user = order.user ? { _id: order.user } : null;
      await claimCoupon(coupon, { email: order.customer.email, user }, order._id);
    } catch {
      problems.push(`coupon ${order.coupon.code} can no longer be applied`);
    }
  }
  return { held, problems };
}

/**
 * Record a payment that has been PROVEN (signature or webhook checked by the caller).
 * Safe to call any number of times. Money that arrives late is never thrown away:
 * the order is brought back, or put on hold with a note for the shop to sort out.
 */
export async function markPaid(orderId, paymentId) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const order = await Order.findById(orderId);
    if (!order) return null;
    if (order.payment?.paidAt) {
      const other = order.payment.providerPaymentId !== paymentId;
      const text = `A second payment (${paymentId}) arrived for this order. Please check it in Razorpay and refund it.`;
      if (other && !order.notes.some((n) => n.text === text)) await addNote(order._id, text);
      return order;
    }

    const set = { 'payment.paidAt': new Date(), 'payment.providerPaymentId': paymentId };
    let again = null;
    if (order.status === 'pending') {
      set.status = confirmedStatus(order);
    } else if (order.status === 'failed' || (order.status === 'cancelled' && order.cancelReason === 'unpaid')) {
      again = await reclaim(order);
      set.status = again.problems.length ? 'on_hold' : confirmedStatus(order);
      set.stockTaken = again.held.length > 0;
      set.stockHeld = again.held;
    } else if (order.status === 'cancelled') {
      set.status = 'on_hold'; // the shop cancelled it on purpose: a person has to decide
    }

    const updated = await Order.findOneAndUpdate(
      { _id: order._id, status: order.status, 'payment.paidAt': null },
      { $set: set },
      { returnDocument: 'after' }
    );
    if (!updated) {
      // Someone else changed the order meanwhile: undo and look again.
      if (again) {
        await returnStock(again.held);
        // Keep the coupon if the other change was this same payment being recorded.
        if (!(await Order.exists({ _id: order._id, 'payment.paidAt': { $ne: null } }))) await releaseCoupon(order._id);
      }
      continue;
    }

    if (updated.status === 'on_hold' && order.status !== 'on_hold') {
      const why = again?.problems.length ? again.problems.join(' and ') : 'the order had been cancelled';
      await addNote(updated._id, `Payment received, but ${why}. Please contact the customer or refund.`);
    }
    const done = await ensureInvoiceNumber(updated);
    await announce(done);
    return done;
  }
  throw new HttpError(409, 'This order is being updated. Please try again.');
}

// Which status the shop may move an order to. "refunded" is only reached by recording a refund.
export const NEXT_STATUSES = {
  pending: ['processing', 'pre_ordered', 'on_hold', 'cancelled', 'failed'],
  on_hold: ['processing', 'pre_ordered', 'completed', 'cancelled'],
  processing: ['on_hold', 'completed', 'cancelled'],
  pre_ordered: ['processing', 'on_hold', 'completed', 'cancelled'],
  completed: [],
  cancelled: [],
  failed: ['cancelled'],
  refunded: [],
};

/** A status change made by an admin. */
export async function changeStatus(order, status) {
  if (status === order.status) return order;
  if (!NEXT_STATUSES[order.status]?.includes(status)) {
    throw new HttpError(400, `An order that is ${order.status} cannot be changed to ${status}.`);
  }
  const filter = { _id: order._id, status: order.status };
  let updated;
  if (status === 'cancelled' || status === 'failed') {
    updated = await close(filter, { status, cancelReason: 'admin' });
  } else {
    const set = { status, announcedAt: order.announcedAt || new Date() }; // the shop has seen it
    if (status === 'completed') {
      set['shipment.shippedAt'] = new Date();
      // Cash on delivery: the parcel being delivered is when the money arrives.
      if (order.paymentMethod === 'cod' && !order.payment?.paidAt) set['payment.paidAt'] = new Date();
    }
    updated = await Order.findOneAndUpdate(filter, { $set: set }, { returnDocument: 'after' });
  }
  if (!updated) throw new HttpError(409, 'This order has just changed. Please reload it.');
  if (status === 'completed') await forgetStock(updated.stockHeld);

  if (CONFIRMED.includes(status)) updated = await ensureInvoiceNumber(updated);
  if (status === 'completed') void mailCustomer('order_completed', updated);
  else if (status === 'cancelled') void mailCustomer('order_cancelled', updated);
  else if (CONFIRMED.includes(status) && ['pending', 'on_hold'].includes(order.status)) {
    void mailCustomer(status === 'pre_ordered' ? 'order_preordered' : 'order_received', updated);
  }
  return updated;
}

export async function addOrderNote(order, { text, author, emailCustomer }) {
  const note = { text, author, emailedCustomer: Boolean(emailCustomer), at: new Date() };
  const updated = await Order.findByIdAndUpdate(order._id, { $push: { notes: note } }, { returnDocument: 'after' });
  if (emailCustomer) void mailCustomer('order_note', updated, { text });
  return updated;
}

/** Call ONLY after the person has proven they own the email address. */
export async function linkGuestOrders(user) {
  if (!user?.email) return 0;
  const { modifiedCount } = await Order.updateMany(
    { user: null, 'customer.email': String(user.email).toLowerCase() },
    { $set: { user: user._id || user.id } }
  );
  return modifiedCount;
}
