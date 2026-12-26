// A customer who closed the payment window and tries again (other payment method, other cart or address)
// is still holding their first order's coupon and stock. The new order replaces that one, but only when
// it is certain that no money has been taken or is on its way.
import { Order } from '../models/Order.js';
import { settlePayment } from './capture.js';
import { HttpError, str } from './http.js';
import { addNote, close } from './orderService.js';
import { canSee } from './orderViews.js';
import { listOrderPayments } from './razorpay.js';

const ACTIVE = ['processing', 'pre_ordered', 'on_hold', 'completed'];

/** The earlier order, only with proof it is theirs: its secret token, or being signed in as its owner. */
export async function findPrevious(previous, user) {
  const number = str(previous?.number, 60);
  if (!number) return null;
  const order = await Order.findOne({ number, wpId: null }).select('+emailTokenHashes');
  // An admin may look at any order, but must not replace a customer's order by naming it here.
  const person = user ? { _id: user._id || user.id } : null;
  return order && order.paymentMethod === 'razorpay' && canSee(order, person, str(previous.token, 200)) ? order : null;
}

const alreadyPaid = (order) =>
  new HttpError(409, `Your earlier order ${order.number} has already been paid, so we have not placed a second one. Check your email, or write to us.`, {
    previousOrder: order.number,
  });

const stillPaying = (order) =>
  new HttpError(409, `We are still checking the payment for your earlier order ${order.number}. Please wait a few minutes and try again.`);

/** Ask Razorpay before touching anything: a paid or half-paid order must stay. */
async function assertUnpaid(order) {
  let payments;
  try {
    payments = await listOrderPayments(order.payment.providerOrderId);
  } catch {
    throw stillPaying(order);
  }
  const money = payments.find((p) => ['captured', 'authorized'].includes(p.status));
  if (money) {
    const now = await settlePayment(order, money.id);
    throw now.payment?.paidAt ? alreadyPaid(order) : stillPaying(order);
  }
  if (payments.some((p) => p.status === 'created')) throw stillPaying(order);
}

export async function replacePrevious(previous, user) {
  const order = await findPrevious(previous, user);
  if (!order) return;
  if (order.payment?.paidAt) {
    if (ACTIVE.includes(order.status)) throw alreadyPaid(order);
    return;
  }
  if (!['pending', 'failed'].includes(order.status)) return;
  await assertUnpaid(order);
  const closed = await close(
    { _id: order._id, status: order.status, 'payment.paidAt': null },
    { status: 'cancelled', cancelReason: 'replaced' }
  );
  if (closed) {
    await addNote(order._id, 'Replaced by a newer order from the same customer before it was paid.');
  } else if ((await Order.findById(order._id)).payment?.paidAt) {
    throw alreadyPaid(order); // the money arrived while we were looking
  }
}
