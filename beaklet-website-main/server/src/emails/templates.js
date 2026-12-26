// What each email says. Wording follows WooCommerce's defaults plus the lines added on the live shop.
import { otherGateway } from '../lib/gateway.js';
import { removeLinks } from '../lib/links.js';
import { inr } from './layout.js';

const THANKS = (ctx) => `Thanks again! If you need any help with your order, please contact us at ${ctx.store.storeEmail}.`;

const fullName = (o) =>
  [o.shipping?.firstName, o.shipping?.lastName].filter(Boolean).join(' ') || o.customer?.name || '';
// Names, addresses and notes are typed by whoever places an order, with any email address. Links are
// left out of everything we send to customers, so the shop cannot be used to mail them to strangers.
const noLinks = (text) => removeLinks(text);
const hello = (name) => (name ? `Hi ${noLinks(name)},` : 'Hi,');
const greet = (o) => hello(o.shipping?.firstName || o.billing?.firstName || '');

const addressText = (a) =>
  a &&
  [[a.firstName, a.lastName].filter(Boolean).join(' ') || a.name, a.line1, a.line2, `${a.city || ''} ${a.pincode || ''}`.trim(), a.state, a.phone]
    .filter(Boolean)
    .join('\n');

// Which pens are packed together: the boxes are numbered 1, 2, 3 in the order they appear.
const boxLabels = (lines) => {
  const ids = [...new Set(lines.filter((l) => l.inGiftBox).map((l) => l.boxId || ''))];
  return lines.map((l) => (l.inGiftBox ? `Gift box ${ids.indexOf(l.boxId || '') + 1}` : ''));
};

const lineLabel = (l, box) =>
  `${l.name || l.slug} × ${l.quantity}${l.nib ? ` (nib ${l.nib})` : ''}` +
  `${box ? `\n${box}` : ''}${l.giftWrap ? '\nGift wrapped' : ''}${l.giftNote ? `: “${l.giftNote}”` : ''}`;

/** The items, totals and address shared by every order email. */
function orderBlocks(order, orderUrl, { toCustomer = false } = {}) {
  const typed = toCustomer ? noLinks : (text) => text;
  const totals = [['Subtotal', inr(order.subtotalPaise)]];
  if (order.giftWrapPaise) totals.push(['Gift wrap', inr(order.giftWrapPaise)]);
  if (order.discountPaise) totals.push([`Discount${order.coupon?.code ? ` (${order.coupon.code})` : ''}`, `-${inr(order.discountPaise)}`]);
  totals.push(['Shipping', order.shippingPaise ? inr(order.shippingPaise) : 'Free shipping']);
  if (order.paymentMethod) {
    totals.push(['Payment method', order.paymentMethod === 'cod' ? 'Cash on delivery' : `Online payment (${otherGateway(order) || 'Razorpay'})`]);
  }
  totals.push(['Total (GST included)', inr(order.totalPaise)]);
  const address = typed(addressText(order.shipping) || '');
  const boxes = boxLabels(order.lines || []);
  return [
    { heading: `Order ${order.number}` },
    { rows: (order.lines || []).map((l, i) => [lineLabel({ ...(l.toObject?.() ?? l), giftNote: l.giftNote && typed(l.giftNote) }, boxes[i]), inr(l.unitPricePaise * l.quantity)]) },
    { rows: totals },
    order.note && `Your note: ${typed(order.note)}`,
    address && { heading: 'Shipping address' },
    address,
    orderUrl && { button: { label: 'View your order', url: orderUrl } },
  ];
}

/** Customer order email: greeting, one sentence, the order, the sign-off. */
const customerOrder = (subject, title, sentence, extra = () => []) => ({ data, ctx }) => ({
  subject: subject(data.order, ctx),
  title: title(data.order),
  blocks: [greet(data.order), sentence(data.order, data), ...extra(data), ...orderBlocks(data.order, data.orderUrl, { toCustomer: true }), THANKS(ctx)],
});

/** Shop (owner) order email. */
const shopOrder = (subject, title, sentence, signOff) => ({ data, ctx }) => ({
  subject: `[${ctx.store.storeName}]: ${subject(data.order)}`,
  title: title(data.order),
  blocks: [
    sentence(data.order),
    { rows: [['Email', data.order.customer?.email || ''], ['Phone', data.order.customer?.phone || data.order.shipping?.phone || '']] },
    ...orderBlocks(data.order),
    { button: { label: 'Open in admin', url: `${ctx.baseUrl}/admin/orders/${data.order.number}` } },
    signOff,
  ],
});

const tracking = ({ order }) => {
  const s = order.shipment || {};
  if (!s.trackingNumber && !s.trackingUrl) return [];
  return [
    { rows: [['Courier', s.courier || '-'], ['Tracking number', s.trackingNumber || '-']] },
    s.trackingUrl && { button: { label: 'Track your parcel', url: s.trackingUrl } },
  ];
};

const formRows = (d) =>
  [
    ['Name', d.name],
    ['Email', d.email],
    ['Phone', d.phone],
    ['Order number', d.orderNumber],
    ['Topic', d.subject],
    ['Product', d.product],
    ['Reason', d.reason],
    ['Photos', d.photoCount ? `${d.photoCount} attached (see admin)` : ''],
  ].filter(([, value]) => value);

const paymentFailed = shopOrder(
  (o) => `Order #${o.number} has failed`,
  (o) => `Order failed: #${o.number}`,
  (o) => `Payment for order #${o.number} from ${fullName(o) || o.customer?.email} has failed.`,
  'Hopefully they’ll be back. You may want to get in touch with them.'
);

const refundFailed = (args) =>
  shopOrder(
    (o) => `Refund failed on order #${o.number}`,
    (o) => `Refund failed: #${o.number}`,
    (o) => `A refund of ${inr(args.data.refundFailedPaise)} on order #${o.number} failed at Razorpay.`,
    'The customer has not been paid back. Check the payment in Razorpay and refund it again.'
  )(args);

export const templates = {
  order_new_shop: shopOrder(
    (o) => `You’ve got a new order: #${o.number}`,
    (o) => `New order: #${o.number}`,
    (o) => `You’ve received the following order from ${fullName(o) || o.customer?.email}:`,
    'Congratulations on the sale!'
  ),
  // Also used when a refund fails at Razorpay: the shop must know the customer has not been paid back.
  order_failed_shop: (args) => (args.data.refundFailedPaise ? refundFailed(args) : paymentFailed(args)),
  order_received: customerOrder(
    (_o, ctx) => `Your ${ctx.store.storeName} order has been received!`,
    () => 'Thank you for your order',
    (o) =>
      o.paymentMethod === 'cod'
        ? `Just to let you know — we’ve received your order #${o.number}, and it is now being processed. Please keep cash ready for delivery.`
        : `Just to let you know — we’ve received your order #${o.number}, and it is now being processed.`
  ),
  order_preordered: customerOrder(
    (_o, ctx) => `Your ${ctx.store.storeName} pre-order has been received!`,
    () => 'Thank you for your pre-order',
    (o) => `We’ve received your pre-order #${o.number}. We will send it as soon as it is ready and let you know when it ships.`
  ),
  order_completed: customerOrder(
    (o, ctx) => `Your ${ctx.store.storeName} order #${o.number} is on its way`,
    () => 'Good things are heading your way!',
    (o) => `We have finished processing your order #${o.number} and it has been shipped.`,
    tracking
  ),
  order_cancelled: customerOrder(
    (o, ctx) => `[${ctx.store.storeName}]: Order #${o.number} has been cancelled`,
    (o) => `Order cancelled: #${o.number}`,
    (o) => `Your order #${o.number} has been cancelled.`
  ),
  order_refunded: customerOrder(
    (o, ctx) => `Your ${ctx.store.storeName} order #${o.number} has been refunded`,
    (o) => `Order refunded: #${o.number}`,
    (o) => {
      const last = o.refunds?.[o.refunds.length - 1];
      return `A refund${last ? ` of ${inr(last.amountPaise)}` : ''} has been made on your order #${o.number}.`;
    }
  ),
  order_note: customerOrder(
    (o) => `Note added to your order #${o.number}`,
    () => 'A note has been added to your order',
    () => 'The following note has been added to your order:',
    (data) => [`“${data.text || ''}”`, 'As a reminder, here are your order details:']
  ),
  low_stock_shop: ({ data, ctx }) => ({
    subject: `[${ctx.store.storeName}] ${data.product.stock > 0 ? 'Product low in stock' : 'Product out of stock'}: ${data.product.name}`,
    title: data.product.stock > 0 ? 'Product low in stock' : 'Product out of stock',
    blocks: [{ rows: [['Product', data.product.name], ['SKU', data.product.sku || '-'], ['Left in stock', String(data.product.stock)]] }],
  }),
  account_new: ({ data, ctx }) => ({
    subject: `Your ${ctx.store.storeName} account has been created!`,
    title: `Welcome to ${ctx.store.storeName}`,
    blocks: [
      hello(data.firstName),
      `Thanks for creating an account on ${ctx.store.storeName}. Your username is ${data.email}. Set your password to see your orders and save your address.`,
      { button: { label: 'Set your new password', url: data.link } },
      'This link works for 48 hours.',
      'We look forward to seeing you soon.',
    ],
  }),
  account_changed: ({ data, ctx }) => ({
    subject: `Your ${ctx.store.storeName} account was changed`,
    title: 'Your account was changed',
    blocks: [
      hello(data.firstName),
      `There was a change to your ${data.changed || 'sign-in details'} on ${ctx.store.storeName}.`,
      `If this was not you, please write to us at ${ctx.store.storeEmail} straight away.`,
    ],
  }),
  password_reset: ({ data, ctx }) => ({
    subject: `Password reset request for ${ctx.store.storeName}`,
    title: 'Password reset request',
    blocks: [
      hello(data.firstName),
      `Someone has requested a new password for your ${ctx.store.storeName} account. If you didn’t make this request, just ignore this email.`,
      { button: { label: 'Reset your password', url: data.link } },
      'This link works for one hour.',
    ],
  }),
  contact_shop: ({ data, ctx }) => ({
    subject: `[${ctx.store.storeName}] Contact form: ${data.subject || 'New message'}`,
    title: 'New message from the website',
    blocks: [{ rows: formRows(data) }, { heading: 'Message' }, data.message],
  }),
  return_shop: ({ data, ctx }) => ({
    subject: `[${ctx.store.storeName}] Return request for order ${data.orderNumber}`,
    title: 'New return request',
    blocks: [{ rows: formRows(data) }, data.message && { heading: 'Details' }, data.message, { button: { label: 'Open in admin', url: `${ctx.baseUrl}/admin/messages` } }],
  }),
  cart_reminder: ({ data, ctx }) => ({
    subject: `You left something at ${ctx.store.storeName}`,
    title: 'Your pen is still waiting',
    blocks: [
      'Hi,',
      'You left these in your cart. We have saved them for you.',
      { rows: (data.items || []).map((i) => [i.name, `× ${i.quantity}`]) },
      { button: { label: 'Return to your cart', url: data.restoreUrl } },
      `Don’t want reminders? Unsubscribe here: ${data.unsubscribeUrl}`,
    ],
  }),
};
