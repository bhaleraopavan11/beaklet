// Razorpay calls this directly, so an order is marked paid even if the customer closed the tab.
// app.js hands us the raw bytes because the signature covers exactly those.
import { Router } from 'express';
import { Order } from '../models/Order.js';
import { noteWrongAmount, settlePayment } from '../lib/capture.js';
import { HttpError, wrap } from '../lib/http.js';
import { markFailed, markPaid } from '../lib/orderService.js';
import { validWebhookSignature } from '../lib/razorpay.js';
import { failProviderRefund, recordProviderRefund } from '../lib/refunds.js';

const router = Router();

router.post(
  '/razorpay',
  wrap(async (req, res) => {
    if (!Buffer.isBuffer(req.body) || !validWebhookSignature(req.body, req.get('x-razorpay-signature'))) {
      throw new HttpError(400, 'Bad signature.');
    }
    let event;
    try {
      event = JSON.parse(req.body.toString('utf8'));
    } catch {
      throw new HttpError(400, 'Bad body.');
    }

    if (event.event?.startsWith('refund.')) {
      const refund = event.payload?.refund?.entity;
      if (refund && event.event === 'refund.processed') await recordProviderRefund(refund);
      if (refund && event.event === 'refund.failed') await failProviderRefund(refund);
    } else if (['payment.captured', 'payment.authorized', 'payment.failed'].includes(event.event)) {
      const payment = event.payload?.payment?.entity || {};
      const orderId = String(payment.order_id || '');
      const order = orderId && (await Order.findOne({ 'payment.providerOrderId': orderId }));
      if (order && event.event === 'payment.failed') {
        await markFailed(order._id);
      } else if (order && event.event === 'payment.authorized') {
        if (!order.payment.paidAt) await settlePayment(order, String(payment.id));
      } else if (order) {
        if (payment.amount === order.totalPaise && payment.currency === 'INR') await markPaid(order._id, String(payment.id));
        else await noteWrongAmount(order, payment);
      }
    }
    // Always "ok" for a genuine call, or Razorpay keeps sending events we do not use.
    res.json({ ok: true });
  })
);

export default router;
