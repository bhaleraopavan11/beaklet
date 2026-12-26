import { Router } from 'express';
import { Order } from '../models/Order.js';
import { assertUnused, findCoupon } from '../lib/coupons.js';
import { HttpError, str, wrap } from '../lib/http.js';
import { INDIAN_STATES } from '../lib/orderInput.js';
import { settlePayment } from '../lib/capture.js';
import { writeInvoice } from '../lib/invoice.js';
import { ensureInvoiceNumber, placeOrder } from '../lib/orderService.js';
import { canSee, publicOrder } from '../lib/orderViews.js';
import { findPrevious } from '../lib/previousOrder.js';
import { priceCart, totals } from '../lib/pricing.js';
import { showPaymentErrors, validPaymentSignature } from '../lib/razorpay.js';
import { getSettings } from '../lib/settings.js';

const router = Router();

/** The same "not found" whether the order is missing or not yours, so numbers cannot be probed. */
async function visibleOrder(req, token) {
  const order = await Order.findOne({ number: String(req.params.number) }).select('+emailTokenHashes');
  if (!order || !canSee(order, req.user, token)) throw new HttpError(404, 'Order not found.');
  return order;
}

// Trusted totals for the cart and checkout pages. A bad coupon does not fail the quote; it is explained instead.
router.post(
  '/quote',
  wrap(async (req, res) => {
    // An unpaid order of their own still holds its coupon and pens; do not count those against them.
    const found = await findPrevious(req.body.previous, req.user);
    const own = found && found.status === 'pending' && !found.payment?.paidAt ? found : null;
    const held = new Map((own?.stockTaken ? own.stockHeld : []).map((h) => [String(h.product), h.quantity]));
    const priced = await priceCart(req.body.items, { held });
    let coupon = null;
    let couponError;
    if (req.body.couponCode) {
      try {
        const asked = await findCoupon(req.body.couponCode);
        // Only for the signed-in person. Checking a typed email would tell anyone what that address has used;
        // placing the order still checks it.
        if (req.user) await assertUnused(asked, { user: req.user }, own?._id);
        coupon = asked;
      } catch (err) {
        if (!err.status) throw err;
        couponError = err.message;
      }
    }
    const state = INDIAN_STATES.includes(req.body.state) ? req.body.state : undefined;
    res.json({
      lines: priced.lines.map(({ product, ...line }) => line),
      ...totals(priced, coupon, state),
      coupon: coupon ? { code: coupon.code, percent: coupon.percent } : null,
      couponError,
      isPreOrder: priced.isPreOrder,
    });
  })
);

router.post(
  '/',
  wrap(async (req, res) => {
    const { order, accessToken, razorpay } = await placeOrder(req.body, req.user);
    res.status(201).json({
      number: order.number,
      accessToken,
      totalPaise: order.totalPaise,
      status: order.status,
      razorpay,
    });
  })
);

// The browser comes back from the payment window. Nothing it says counts without Razorpay's signature.
router.post(
  '/:number/verify',
  wrap(async (req, res) => {
    const order = await visibleOrder(req, str(req.body.accessToken, 200));
    const orderId = str(req.body.razorpay_order_id, 100);
    const paymentId = str(req.body.razorpay_payment_id, 100);
    const signature = str(req.body.razorpay_signature, 200);
    // The signature must be for THIS order's payment, or a cheap order's proof could pay a dear one.
    if (!paymentId || orderId !== order.payment?.providerOrderId || !validPaymentSignature(orderId, paymentId, signature)) {
      throw new HttpError(400, 'We could not confirm that payment.');
    }
    // Captured (or captured now) makes it paid. Otherwise it stays pending and the webhook finishes it.
    const paid = await settlePayment(order, paymentId);
    res.json({ number: paid.number, status: paid.status });
  })
);

router.get(
  '/:number',
  wrap(async (req, res) => {
    const order = await visibleOrder(req, str(req.query.token, 200));
    res.set('Cache-Control', 'private, no-store');
    res.json(publicOrder(order));
  })
);

router.get(
  '/:number/invoice.pdf',
  wrap(async (req, res) => {
    let order = await visibleOrder(req, str(req.query.token, 200));
    const unpaid = order.paymentMethod === 'razorpay' && !order.payment?.paidAt;
    if (!order.invoiceNumber && (unpaid || ['cancelled', 'failed'].includes(order.status))) {
      throw new HttpError(409, 'There is no invoice for this order yet.');
    }
    order = await ensureInvoiceNumber(order);
    const store = await getSettings();
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="invoice-${order.number.replace(/[^\w-]/g, '')}.pdf"`,
      'Cache-Control': 'private, no-store',
    });
    writeInvoice(order, store, res);
  })
);

router.use(showPaymentErrors);

export default router;
