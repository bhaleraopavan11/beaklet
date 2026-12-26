// A checkout signature only proves the bank AUTHORISED the money. It is ours once it is CAPTURED, so
// before calling an order paid we ask Razorpay, and capture it ourselves if that has not happened.
import { Order } from '../models/Order.js';
import { markPaid } from './orderService.js';
import { capturePayment, fetchPayment } from './razorpay.js';

export async function noteWrongAmount(order, payment) {
  const text = `Payment ${String(payment.id)} was for a different amount or currency (${Number(payment.amount)} ${String(payment.currency)}). Not marked as paid: please check it in Razorpay.`;
  await Order.updateOne(
    { _id: order._id, 'notes.text': { $ne: text } },
    { $push: { notes: { text, author: 'system', emailedCustomer: false, at: new Date() } } }
  );
}

/**
 * Mark the order paid if the payment really is (or can now be) captured for exactly its total.
 * Otherwise the order comes back unchanged: Razorpay's webhook will finish it later.
 */
export async function settlePayment(order, paymentId) {
  try {
    let payment = await fetchPayment(paymentId);
    if (payment.order_id !== order.payment?.providerOrderId) return order;
    if (payment.amount !== order.totalPaise || payment.currency !== 'INR') {
      await noteWrongAmount(order, payment);
      return order;
    }
    if (payment.status === 'authorized') {
      try {
        payment = await capturePayment(paymentId, order.totalPaise);
      } catch {
        payment = await fetchPayment(paymentId); // it may have been captured meanwhile
      }
    }
    return payment.status === 'captured' ? await markPaid(order._id, paymentId) : order;
  } catch (err) {
    if (!err.status) throw err;
    return order; // Razorpay could not be asked: stay as we were
  }
}
