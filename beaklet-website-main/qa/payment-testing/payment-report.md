# Razorpay transaction security

Never tried against real Razorpay, by the developer or by QA. No live keys were used.

| Requirement | Status | Evidence |
|---|---|---|
| Order and amount created on the server from the database | PASS (inspection) | `orderService.placeOrder`, `pricing.priceCart` |
| Browser payment status never trusted; signature checked for this order | PASS | PAY-SIG-01/02, PAY-UI-01 |
| Webhook signature over the raw body | PASS | PAY-SIG-03 |
| Paid only when captured, right amount, INR, same Razorpay order | PASS (inspection) | `capture.js`, `webhooks.js`; PAY-WEBHOOK-01, PAY-OWN-01 written |
| Duplicate callbacks and webhooks idempotent | PASS (inspection) | conditional updates in `markPaid`; developer tests not run |
| Late payment after expiry or cancel is not lost | PASS (inspection) | order reopened or put on hold |
| Refund reserved before calling Razorpay; idempotency key; never above paid | PASS (inspection) | `refunds.js`; PAY-RACE-01 written |
| Failed refund is undone and the shop told | PASS (inspection) | `failProviderRefund` |
| COD and imported orders are refunded by hand | PASS (inspection) | only `pay_` ids go to Razorpay |
| Secrets absent from client and API | PASS | SEC-SECRET-01; `/config` returns no secret |
| Cancel versus webhook race | NOT TESTED | PAY-RACE-02 written |
| UPI, card, failure, cancel, pending, delayed confirmation, refunds in test mode | BLOCKED | test keys, webhook secret, staging URL |

## Related defects
BUG-004 (100%-off order shows an error), BUG-008 (unpaid order can be completed).

## Design point to decide
A single failed attempt marks the order failed and frees stock while the customer can still retry in the open window. If someone else buys the last pen meanwhile, a successful retry ends "on hold" with money taken.

## Checked against Razorpay documentation (24 Dec 2026)
| Rule | Razorpay docs | Code |
|---|---|---|
| Checkout signature is `hmac_sha256(order_id + "\|" + payment_id, key_secret)` | [integration steps](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) | matches; also requires the order id stored on the server |
| Webhooks: `X-Razorpay-Signature` over the raw body with the webhook secret | [validate webhooks](https://razorpay.com/docs/webhooks/validate-test/) | matches |
| Safe refund retries with the `X-Refund-Idempotency` header (key of 10+ characters) | [normal refunds](https://razorpay.com/docs/api/refunds/create-normal/) | matches (24-character id) |

Confirm event names and capture settings in the dashboard during test-mode runs.
