import { Router } from 'express';
import { Order, ORDER_STATUSES } from '../../models/Order.js';
import { audit } from '../../lib/audit.js';
import { diff } from '../../lib/auditDiff.js';
import { ordersCsv } from '../../lib/csv.js';
import { HttpError, listResult, pageParams, searchRegex, str, wrap } from '../../lib/http.js';
import { addOrderNote, changeStatus, NEXT_STATUSES } from '../../lib/orderService.js';
import { adminOrder } from '../../lib/orderViews.js';
import { showPaymentErrors } from '../../lib/razorpay.js';
import { checkRefund, refundOrder } from '../../lib/refunds.js';

const router = Router();

function listFilter(query) {
  const filter = {};
  if (ORDER_STATUSES.includes(query.status)) filter.status = query.status;
  const q = str(query.q, 100) && searchRegex(query.q);
  if (q) filter.$or = [{ number: q }, { 'customer.name': q }, { 'customer.email': q }, { 'customer.phone': q }];
  return filter;
}

async function load(number) {
  const order = await Order.findOne({ number: String(number) });
  if (!order) throw new HttpError(404, 'Order not found.');
  return order;
}

router.get(
  '/',
  wrap(async (req, res) => {
    const filter = listFilter(req.query);
    const page = pageParams(req.query);
    const [items, total] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip(page.skip).limit(page.limit).lean(),
      Order.countDocuments(filter),
    ]);
    res.json(listResult(items.map(adminOrder), total, page));
  })
);

// Before "/:number", or "export.csv" would be read as an order number.
router.get(
  '/export.csv',
  wrap(async (req, res) => {
    const orders = await Order.find(listFilter(req.query)).sort({ createdAt: -1 }).lean();
    await audit(req, 'export.orders', 'order', undefined, { label: `${orders.length} orders` });
    res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="orders.csv"', 'Cache-Control': 'no-store' });
    res.send(ordersCsv(orders));
  })
);

router.get('/:number', wrap(async (req, res) => res.json(adminOrder(await load(req.params.number)))));

router.patch(
  '/:number',
  wrap(async (req, res) => {
    let order = await load(req.params.number);
    const body = req.body || {};
    const status = body.status === undefined ? undefined : String(body.status);
    // Checked before anything is saved, so a refused status change leaves the order as it was.
    if (status !== undefined && status !== order.status && !NEXT_STATUSES[order.status]?.includes(status)) {
      throw new HttpError(400, `An order that is ${order.status} cannot be changed to ${status}.`);
    }
    const set = {};
    for (const [field, max] of [['trackingNumber', 100], ['courier', 80], ['trackingUrl', 500]]) {
      if (body[field] !== undefined) set[`shipment.${field}`] = str(body[field], max);
    }
    // The link goes into the customer's email, so it has to be a normal web address.
    if (set['shipment.trackingUrl'] && !/^https?:\/\//i.test(set['shipment.trackingUrl'])) {
      throw new HttpError(400, 'The tracking link must start with https://', { trackingUrl: 'Start the link with https://' });
    }
    // Tracking is saved first so the "completed" email already contains it.
    if (Object.keys(set).length) {
      const before = order.shipment;
      order = await Order.findByIdAndUpdate(order._id, { $set: set }, { returnDocument: 'after' });
      const changes = diff(before, order.shipment, Object.keys(set).map((k) => k.split('.')[1]));
      if (Object.keys(changes).length) await audit(req, 'order.tracking', 'order', order._id, { label: order.number, changes });
    }
    if (status !== undefined && status !== order.status) {
      const from = order.status;
      order = await changeStatus(order, status);
      await audit(req, 'order.status', 'order', order._id, { label: order.number, changes: { status: [from, order.status] } });
    }
    res.json(adminOrder(order));
  })
);

router.post(
  '/:number/notes',
  wrap(async (req, res) => {
    const order = await load(req.params.number);
    const text = str(req.body.text, 2000);
    if (!text) throw new HttpError(400, 'Please write a note.', { text: 'Please write a note.' });
    const updated = await addOrderNote(order, { text, author: req.user?.email || 'admin', emailCustomer: req.body.emailCustomer === true });
    await audit(req, 'order.note', 'order', order._id, { label: order.number, changes: { emailCustomer: req.body.emailCustomer === true } });
    res.status(201).json(adminOrder(updated));
  })
);

router.post(
  '/:number/refund',
  wrap(async (req, res) => {
    const order = await load(req.params.number);
    const amount = req.body?.amountPaise;
    // Only a number or digits: Number() would read true as 1 paisa.
    const amountPaise = typeof amount === 'number' || (typeof amount === 'string' && /^\d+$/.test(amount)) ? Number(amount) : NaN;
    const reason = str(req.body?.reason, 500);
    const record = (action, extra) => audit(req, action, 'order', order._id, { label: order.number, changes: { amountPaise, reason, ...extra } });
    let updated;
    try {
      updated = await refundOrder(order, { amountPaise, reason, by: req.user?.email || 'admin' });
    } catch (err) {
      // Refused or uncertain refunds are part of the money trail too; typing mistakes are not.
      if (err.status !== 400) await record('order.refund_failed', { error: err.message });
      throw err;
    }
    await record('order.refund');
    res.json(adminOrder(updated));
  })
);

router.post(
  '/:number/refunds/:refundId/check',
  wrap(async (req, res) => {
    const order = await load(req.params.number);
    const updated = await checkRefund(order, String(req.params.refundId));
    await audit(req, 'order.refund_check', 'order', order._id, { label: order.number, changes: { refundId: String(req.params.refundId) } });
    res.json(adminOrder(updated));
  })
);

router.use(showPaymentErrors);

export default router;
