// Who may see an order, what they see, and the emails that go out about it.
import { publicUrl, sendEmail } from '../emails/index.js';
import { Order } from '../models/Order.js';
import { hashToken, newToken } from './auth.js';
import { otherGateway } from './gateway.js';
import { logger } from './logger.js';
import { getSettings } from './settings.js';

export const orderUrl = (number, token) => `${publicUrl()}/order-placed/${encodeURIComponent(number)}?token=${token}`;

export function canSee(order, user, token) {
  if (user?.role === 'admin') return true;
  if (user && order.user && String(order.user) === String(user._id || user.id)) return true;
  if (typeof token !== 'string' || !token) return false;
  const hash = hashToken(token);
  return order.accessTokenHash === hash || (order.emailTokenHashes || []).includes(hash);
}

/** The order as its customer may see it: no internal notes, no hashes, no payment ids. */
export function publicOrder(o) {
  return {
    number: o.number,
    status: o.status,
    createdAt: o.createdAt,
    customer: o.customer,
    shipping: o.shipping,
    billing: o.billing,
    note: o.note,
    lines: o.lines.map((l) => {
      const { product, ...line } = l.toObject ? l.toObject() : l;
      return line;
    }),
    subtotalPaise: o.subtotalPaise,
    giftWrapPaise: o.giftWrapPaise,
    discountPaise: o.discountPaise,
    shippingPaise: o.shippingPaise,
    totalPaise: o.totalPaise,
    tax: o.tax,
    coupon: o.coupon?.code ? o.coupon : null,
    paymentMethod: o.paymentMethod,
    gateway: otherGateway(o),
    paid: Boolean(o.payment?.paidAt),
    shipment: o.shipment,
    refunds: (o.refunds || []).filter((r) => !r.unconfirmed).map((r) => ({ amountPaise: r.amountPaise, at: r.at })),
    refundedPaise: o.refundedPaise,
    notes: (o.notes || []).filter((n) => n.emailedCustomer).map((n) => ({ text: n.text, at: n.at })),
    isPreOrder: o.isPreOrder,
    invoiceNumber: o.invoiceNumber,
  };
}

export function adminOrder(o) {
  const { accessTokenHash, emailTokenHashes, ...rest } = o.toObject ? o.toObject() : o;
  return rest;
}

/** Send one email. A broken mail setup must never break an order, so nothing here throws. */
export async function mail(name, to, data) {
  await sendEmail(name, { to, data });
}

// These two often run in the background (`void mailCustomer(…)`). An error escaping there is an unhandled
// rejection, which stops Node, so it is logged here instead.

/** Email the customer about their order, with a link that opens it without signing in. */
export async function mailCustomer(name, order, extra = {}) {
  try {
    const token = newToken();
    await Order.updateOne({ _id: order._id }, { $push: { emailTokenHashes: { $each: [hashToken(token)], $slice: -20 } } });
    await mail(name, order.customer.email, { order: adminOrder(order), orderUrl: orderUrl(order.number, token), ...extra });
  } catch (err) {
    logger.error('customer email not sent', { email: name, order: order?.number, error: err });
  }
}

export async function mailShop(name, data) {
  try {
    const { storeEmail } = await getSettings();
    await mail(name, storeEmail, data);
  } catch (err) {
    logger.error('shop email not sent', { email: name, error: err });
  }
}

export const mailShopAboutOrder = (name, order) =>
  mailShop(name, { order: adminOrder(order), orderUrl: `${publicUrl()}/admin/orders/${encodeURIComponent(order.number)}` });
