// Razorpay's REST API with plain fetch: a few calls and two signatures do not need an SDK.
// Settings are read when used (not at start-up) so tests can point RAZORPAY_API_URL at a fake server.
import crypto from 'node:crypto';
import { HttpError } from './http.js';

/** The app hides the text of 5xx errors (they may hold internals). These ones are written for the customer. */
export function showPaymentErrors(err, _req, res, next) {
  if (!(err instanceof HttpError) || err.status < 500) return next(err);
  res.status(err.status).json({ error: err.message });
}

export const razorpayReady = () => Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
export const razorpayKeyId = () => process.env.RAZORPAY_KEY_ID;

/**
 * `err.definite` says whether Razorpay certainly did nothing. Only a 4xx answer proves that: after a
 * timeout, a dropped connection or a 5xx the money may already have moved.
 */
function failure(status, message, definite) {
  const err = new HttpError(status, message);
  err.definite = definite;
  return err;
}

async function call(method, path, body, headers = {}) {
  if (!razorpayReady()) {
    throw failure(503, 'Online payment is not available yet. Please choose cash on delivery.', true);
  }
  const base = process.env.RAZORPAY_API_URL || 'https://api.razorpay.com/v1';
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
  let res;
  let data;
  try {
    res = await fetch(base + path, {
      method,
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json', ...headers },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    data = await res.json();
  } catch (err) {
    console.error('[razorpay]', err.message);
  }
  // 408 and 409 mean "still working on it", so they prove nothing.
  const refused = res && res.status >= 400 && res.status < 500 && ![408, 409].includes(res.status);
  if (res && !res.ok) {
    console.error('[razorpay]', res.status, data?.error?.description);
    throw failure(502, 'The payment company refused the request. Please try again.', refused);
  }
  if (!data) throw failure(502, 'We could not reach the payment company. Please try again.', false);
  return data;
}

const id = encodeURIComponent;

export const createRazorpayOrder = (amountPaise, receipt) => call('POST', '/orders', { amount: amountPaise, currency: 'INR', receipt });
export const listOrderPayments = async (orderId) => (await call('GET', `/orders/${id(orderId)}/payments`)).items || [];
export const fetchPayment = (paymentId) => call('GET', `/payments/${id(paymentId)}`);
export const capturePayment = (paymentId, amountPaise) =>
  call('POST', `/payments/${id(paymentId)}/capture`, { amount: amountPaise, currency: 'INR' });

/**
 * `ref` is our own id for this one refund attempt. Razorpay keeps it on the refund (so we can find it
 * again and match the webhook) and refuses to make a second refund for the same ref.
 */
export const refundPayment = (paymentId, amountPaise, ref) =>
  call('POST', `/payments/${id(paymentId)}/refund`, { amount: amountPaise, notes: { ref } }, { 'X-Refund-Idempotency': ref });
export const listRefunds = async (paymentId) => (await call('GET', `/payments/${id(paymentId)}/refunds?count=100`)).items || [];

function matches(payload, signature, secret) {
  if (!secret || typeof signature !== 'string') return false;
  const expected = Buffer.from(crypto.createHmac('sha256', secret).update(payload).digest('hex'));
  const given = Buffer.from(signature);
  // Constant-time comparison: how long it takes must not reveal how much of a guess was right.
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

export const validPaymentSignature = (orderId, paymentId, signature) =>
  matches(`${orderId}|${paymentId}`, signature, process.env.RAZORPAY_KEY_SECRET);

export const validWebhookSignature = (rawBody, signature) => matches(rawBody, signature, process.env.RAZORPAY_WEBHOOK_SECRET);
