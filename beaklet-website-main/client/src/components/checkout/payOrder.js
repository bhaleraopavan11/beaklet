import { api } from '../../lib/api.js';
import { openRazorpay } from '../../lib/razorpay.js';
import { orderToken, pendingOrder, previousOrder, saveOrderToken, setPendingOrder } from './orderStore.js';

// The server gives stock back after 60 unpaid minutes, so an older waiting order is not reused.
const REUSE_MS = 50 * 60 * 1000;
const PAID = ['processing', 'completed', 'pre_ordered', 'on_hold'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** The waiting order for exactly this cart and address, if there still is one. */
async function reusable(key) {
  const p = pendingOrder();
  if (!p || p.key !== key || Date.now() - p.at > REUSE_MS) return null;
  try {
    const found = await api.order(p.order.number, orderToken(p.order.number));
    const status = (found.order || found).status;
    if (PAID.includes(status)) return { ...p.order, alreadyPaid: true };
    return status === 'pending' ? p.order : null;
  } catch {
    return p.order; // could not ask: the same order is still safer than a second one
  }
}

/**
 * A new order. An earlier unpaid one (other payment method, cart or address) is named, so the server can
 * cancel it first and free its coupon and stock. It refuses if that one has been paid meanwhile.
 */
async function create(payload) {
  const previous = previousOrder();
  try {
    return await api.createOrder({ ...payload, ...(previous && { previous }) });
  } catch (e) {
    if (e.fields?.previousOrder) setPendingOrder(null); // it is paid: a further order is a new purchase
    throw e;
  }
}

// The money has left the customer's account at this point, so a dropped connection gets a few more tries.
async function verify(number, body) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const { status } = await api.verifyOrder(number, body);
      return !['pending', 'failed'].includes(status); // not yet captured: the webhook will finish it
    } catch (e) {
      if (e.status && e.status < 500) throw e;
      if (attempt >= 3) return false; // the server's webhook will confirm it
      await sleep(1500 * attempt);
    }
  }
}

/**
 * Create the order (or pick up the waiting one) and take payment.
 * Resolves with { number, done: true, confirming? } once it is placed, or { number, done: false, message }.
 */
export async function placeOrder(payload) {
  const online = payload.paymentMethod === 'razorpay';
  const key = JSON.stringify(payload);
  let order = online ? await reusable(key) : null;

  if (!order) {
    order = await create(payload);
    saveOrderToken(order.number, order.accessToken);
    if (online && order.razorpay) setPendingOrder({ key, at: Date.now(), order });
  }
  const finish = (extra) => {
    setPendingOrder(null);
    return { number: order.number, totalPaise: order.totalPaise, done: true, ...extra };
  };
  if (!online || order.alreadyPaid) return finish();
  if (!order.razorpay) {
    // Nothing left to pay (a 100% coupon): the server has already confirmed the order.
    if (PAID.includes(order.status)) return finish();
    throw new Error('Online payment is not available right now. Please choose Cash on Delivery.');
  }

  const { shipping, customer } = payload;
  const result = await openRazorpay({
    razorpay: order.razorpay,
    orderNumber: order.number,
    prefill: { name: `${shipping.firstName} ${shipping.lastName}`, email: customer.email, contact: shipping.phone },
  });
  if (result.status !== 'paid') {
    return {
      number: order.number,
      done: false,
      message: `${result.reason || 'Payment was not completed.'} Your order ${order.number} is saved: press Place Order to try again, or choose Cash on Delivery.`,
    };
  }
  const confirmed = await verify(order.number, { accessToken: order.accessToken, ...result.response });
  return finish({ confirming: !confirmed });
}
