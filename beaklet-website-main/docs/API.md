# API and data contract

The one description of how the browser and the server talk. Change this file in the same commit as the code.

## General
- JSON in, JSON out, under `/api`. Money is always an integer in **paise, GST included**.
- Errors: `{ error: "message for the person", fields?: { fieldName: "message" } }` with a 4xx status.
- Lists in admin: `?page=1&limit=25&q=&status=` → `{ items, total, page, pages }`.
- Login is a random token in the httpOnly cookie `bk_session` (SameSite=Lax, Secure in production). Only its SHA-256 hash is stored (`Session` collection), so a session can be ended at any time. A customer stays signed in until the browser closes (1 day at most), or 30 days with "remember me"; an admin 12 hours, never remembered. An older admin session with more than 12 hours left is refused.
- Passwords: Node `crypto.scrypt`, stored as `scrypt$salt$hash$N$r$p` (N=32768, r=8, p=3). Older `scrypt$salt$hash` entries still work and are upgraded at the next sign-in.
- Every POST/PUT/PATCH/DELETE must come from our own site: `lib/auth.js` `sameOrigin` rejects a foreign `Origin`. The Razorpay webhook and the unsubscribe link are the only exceptions.
- `req.user` is set by `attachUser` (or null). Guards: `requireUser`, `requireAdminUser`.
- Every answer has an `X-Request-Id` header, also written in the log. A sent one of 8 to 64 letters, digits, `_` or `-` is kept.

## Health
| Call | Answer |
|---|---|
| GET `/health/live` | `200 { ok: true }`: the process answers |
| GET `/health` or `/health/ready` | `200 { ok, database: 'up', time }`, or `503` when the database does not answer within 2 seconds or the server is stopping |

## Public shop
| Call | Body | Answer |
|---|---|---|
| GET `/products` | | published products only (`status: 'published'`) |
| GET `/products/:slug` | | product, 404 if not published (an admin may see drafts) |
| GET `/products/:slug/reviews` | | `{ items: [{ name, rating, text, createdAt, verified }], count, average }` approved only; `items` holds the newest 100, `count` and `average` cover all |
| POST `/products/:slug/reviews` | `{ name, email, rating 1-5, text, website }` | `201 { ok, pending: true }`; needs approval in admin |
| POST `/orders/quote` | `{ items, couponCode?, email?, state?, previous? }` | `{ lines, subtotalPaise, giftWrapPaise, discountPaise, shippingPaise, totalPaise, tax: { cgstPaise, sgstPaise, igstPaise }, coupon: { code, percent } or null, couponError? , isPreOrder }` |
| POST `/orders` | `{ items, customer{email}, shipping, billing?, note, couponCode?, paymentMethod: 'razorpay'\|'cod', createAccount?, previous? }` | `201 { number, accessToken, totalPaise, status, razorpay?: { keyId, orderId, amountPaise, currency } }` |
| POST `/orders/:number/verify` | `{ accessToken, razorpay_order_id, razorpay_payment_id, razorpay_signature }` | `{ number, status }`. `status` is still `pending` when Razorpay has not captured the money yet: show "confirming", the webhook finishes it |
| GET `/orders/:number?token=` | | the order as the customer may see it (token, its owner, or admin). `gateway` names another payment company on imported orders |
| GET `/orders/:number/invoice.pdf?token=` | | PDF invoice, same access rule |
| POST `/webhooks/razorpay` | raw body, `x-razorpay-signature` | `{ ok }` |
| POST `/carts/capture` | `{ email, items, couponCode? }` | `{ ok }`: abandoned-cart reminder. Only products on sale are kept. Sent from checkout only while the customer has not pressed "No Thanks" |
| GET `/carts/restore/:token` | | `{ items, couponCode? }` |
| GET `/carts/unsubscribe/:token` | | small HTML page |
| POST `/subscribe` | `{ email, list: 'newsletter'\|'launch', website }` | `{ ok }` |
| POST `/messages` | contact: `{ kind: 'contact', name, email, phone?, topic?, message, website }`. Return: `multipart/form-data` with `kind: 'return'`, `name`, `email`, `orderNumber`, `product`, `reason`, `message?` and up to 4 `photos` (jpg, png, webp, 5 MB each). Photos need an order with that number **and** email; without photos the request always comes through | `201 { ok }` |
| GET `/config` | | `{ razorpayReady, codEnabled, store{…}, analytics{ gaId, clarityId, metaPixelId } }`, never a secret |

### Rules for placing an order
- **`previous: { number, token }`** names the customer's own unpaid online order (its `accessToken`; a signed-in owner needs no token; an admin login is not proof). That order is cancelled first, which frees its coupon and stock. It is **never** cancelled if paid or being paid: Razorpay is asked first, and the answer is `409` (with `fields.previousOrder` when it turns out to be paid). On the quote, the same field stops that order counting against the cart.
- A coupon that no longer applies gives `400` with `fields.couponCode`; the order is never placed at full price instead.
- The quote says "already used" only for the signed-in user, never for a typed email. Placing the order checks the typed email.
- Cash on delivery: at most 20 items per order (`400`, `fields.paymentMethod`), and at most 3 open COD orders (`processing` / `pre_ordered`) from the last 24 hours per email or per phone (last 10 digits) (`429`).
- Names, address lines and city may not contain web links, including bare ones such as `example.com/x` (`lib/links.js`). The same holds for names and addresses saved in the account. In emails to customers, links in names, addresses, the order note and the gift note become `[link removed]`; the shop and admin see them in full.
- A phone number needs at least 10 digits; spaces, `-` and a leading `+` are allowed.
- **Known limit:** cash on delivery orders are not confirmed by OTP or email (the live shop does not do this either). The limits above only slow down fake orders; watch for them.

An address is `{ firstName, lastName, line1, line2?, city, state, pincode, phone, country: 'IN' }`; `state` is the full name used in `client/src/content/indianStates.js`.

## Accounts (`/auth`, `/account`)
POST `/auth/register {email}` (makes the account and emails a link to set a password; same answer whether or not the email already exists) · POST `/auth/login {email, password, remember, code?}` → `{ user }` · POST `/auth/logout` · GET `/auth/me` → `{ user: { id, email, firstName, lastName, role, twoStep? } | null }` (`twoStep` on admins only) · POST `/auth/forgot {email}` always ok · POST `/auth/reset {token, password}` → logs in · GET `/account/orders` → `{ items }` · GET/PUT `/account/addresses` `{ shipping, billing }` · PUT `/account/details { firstName, lastName, email, currentPassword?, newPassword? }` (a new email or password signs out other devices and emails the old address)

- **Admin two-step sign-in:** after a right password, `/auth/login` without `code` answers `401` with `fields.code`; `code` is the 6-digit authenticator code or a recovery code. Each code works once; 5 wrong codes lock this step for 15 minutes (`429`).
- After `/auth/reset`, an admin with two-step sign-in gets `{ user: null, signInRequired: true }` and signs in with a code.

Orders are tied to an account through `order.user`; past guest orders are linked only after the email address is proven (password set through the emailed link).

## Admin (`/admin/...`, role `admin` only)
With `ADMIN_MFA_REQUIRED=true`, an admin without two-step sign-in gets `403` with `fields.mfa: 'setup'` everywhere except `/admin/security`. Answers are not cached (`Cache-Control: no-store`).
- Security (the signed-in admin's own): GET `/security` → `{ enabled, recoveryCodesLeft, required, available }` · POST `/security/mfa/setup {password}` → `{ secret, otpauthUrl }` (`409` without `MFA_SECRET_KEY`) · POST `/security/mfa/enable {code}` → `{ recoveryCodes }` (10, shown once; other devices are signed out) · POST `/security/mfa/disable {password, code}` (`409` while required) · POST `/security/mfa/recovery-codes {password, code}` → `{ recoveryCodes }`. A wrong password or code here is `400`
- Activity log (read only): GET `/audit?entity=&q=&page=&limit=` → `{ items: [{ at, actorEmail, action, entity, entityId, label, changes, ip }], total, page, pages }`
- GET `/admin/summary` → `{ netSalesMonthPaise, ordersMonth, statusCounts, lowStock[], topProduct, newMessages, pendingReviews, salesByDay: [{ date, totalPaise, orders }] (30 days) }`
- Orders: GET `/orders`, GET `/orders/:number`, PATCH `/orders/:number { status?, trackingNumber?, courier?, trackingUrl? }`, POST `/orders/:number/notes { text, emailCustomer }`, POST `/orders/:number/refund { amountPaise, reason }` (`amountPaise` must be a number or digits), POST `/orders/:number/refunds/:refundId/check` (for a refund shown with `unconfirmed: true`: asks Razorpay; returns the order, or `409` if it is too soon to know), GET `/orders/export.csv` (dates are Indian time)
- Products: GET `/products` (all statuses), POST, GET/PUT/DELETE `/products/:id` (delete = archive; a PUT that changes `stock` must also send `stockWas`, the number the screen was showing: `400` without it, `409` with the current number in the message if orders changed it), POST `/uploads` (one image, `file`) → `{ url }`
- Coupons: GET, POST, PUT/DELETE `/coupons/:id`
- Customers: GET `/customers`, GET `/customers/:id` (with their orders)
- Reviews: GET, PATCH `/reviews/:id { status: 'pending'\|'approved'\|'rejected' }`, DELETE
- Messages: GET (`?status=new\|handled&kind=contact\|return`), PATCH `/messages/:id { handled }`, DELETE `/messages/:id` (with its photos, for good), GET `/messages/:id/photos/:index` (the only way to see a customer's photo) · Subscribers: GET, GET `/subscribers/export.csv` · Abandoned carts: GET `/carts`
- Settings: GET/PUT `/settings`; the keys and their defaults are in `server/src/lib/settings.js`
- Which status may follow which: `NEXT_STATUSES` in `server/src/lib/orderService.js`

## Data
**Product**: as in `models/Product.js`, plus `status: draft|published|archived` (replaces `published`), `type: pen|giftbox|accessory`, `comingSoon`, `inkForeground`, `cardCta`, `trackStock`, `stock`, `lowStockAt` (5), `weightGrams`, `dimensionsCm{l,w,h}`, `preOrder { enabled, availableOn }`, `reviewsEnabled`, `wpId`.
**Coupon**: `code` (upper case), `percent`, `active`, `expiresAt`, `perCustomer` (1), `group` (coupons in one group share a single redemption per customer), `usedCount`, `description`.
**Order.status** (the WooCommerce names, so old orders import cleanly): `pending` (waiting for payment) → `processing` → `completed`; also `on_hold`, `pre_ordered`, `cancelled`, `refunded`, `failed`. Shipping is `order.shipment { courier, trackingNumber, trackingUrl, shippedAt }`.
**Order** also has: `user?`, `accessTokenHash`, `billing`, `paymentMethod`, `coupon { code, percent }`, `discountPaise`, `tax`, `refunds[]`, `notes[] { text, author, emailedCustomer, at }`, `isPreOrder`, `stockTaken`, `stockHeld[] { product, quantity, hold }`, `invoiceNumber`, `invoiceSeq`, `announcedAt`, `refundedFrom`, `failedRefundIds`, `wpId?`.
**User.mfa** (admins): `enabled`, `secret` (AES-256-GCM encrypted), `pendingSecret`, `recoveryCodes` (SHA-256 hashes), `lastStep`, `failures`, `lockedUntil`.
**AuditLog**: admin sign-ins (also failed ones), order status, tracking, notes, refunds, product, coupon, review, message and settings changes, exports, photo and customer views. Never edited or deleted by the app.
**Money safety**
- A refund is saved as `unconfirmed` before Razorpay is asked. It is removed only if Razorpay clearly refused (4xx) or "check" shows it was never made; until then the same amount cannot be refunded again. Only `pay_…` payments are refunded online.
- Invoice numbers are one unbroken series (unique `invoiceSeq`).
- The timed job (every 5 minutes) cancels unpaid orders and repairs what a crash left behind: stock or coupons held by no order, confirmed orders without an invoice number or emails (`lib/repair.js`).
- Before cancelling an unpaid online order, the job asks Razorpay. If Razorpay holds a captured or authorised payment, the order is recorded as paid instead (never cancelled). If Razorpay cannot be asked, it tries again, for at most 24 hours.

## Shop rules (copied from the live site, 24 Dec 2026)
1. Prices include 18% GST. Ships to Maharashtra → 9% CGST + 9% SGST; anywhere else in India → 18% IGST. Tax is worked out of the final (discounted) total; CGST and SGST are always equal halves.
2. India only. Shipping is free.
3. Two ways to pay: Razorpay (UPI, cards, net banking) and cash on delivery. COD orders start as `processing`. Razorpay orders start as `pending` and become `processing` **only** after a verified signature or webhook **and** a captured payment for exactly the total.
4. Coupons: one per order. `BEAKLET10` 10%, `DOUL15` 15%, once per customer (by account or billing email). `DOUL10` and `DOUL15` share one redemption (`group: 'DOUL'`). `/checkout/?coupon=CODE` applies one automatically.
5. Gift box: each box holds 2 to 6 pens, at most one of each. Its lines carry `inGiftBox: true` and the same `boxId` (letters, digits, `_`, `-`, up to 40), which quotes, orders and saved carts keep. Lines without a `boxId` count as one box. Gift wrap ₹100 per pen.
6. A pre-order product: button says "Pre-order now", the order becomes `pre_ordered` instead of `processing`.
7. `comingSoon` or draft products cannot be bought. Stock is taken atomically when an order is accepted and given back on cancel, failure or after 60 unpaid minutes.
8. Emails: new order (shop), order received, completed/shipped, refunded, cancelled, failed (shop), new account, reset password, account changed, customer note, pre-order received, low stock (shop), contact and return (shop), abandoned cart. Shop address `official@beaklet.com` (setting).
9. Without SMTP settings, emails are written to the server log and the `EmailLog` collection instead of being sent.

## Forms
`website` is a hidden field people never fill in. If it is filled, the server answers as if all went well and stores nothing.
Checkout errors use the names `email`, `firstName`, `line1`, `pincode`… for shipping and `billing.firstName`… for billing.

## Limits (per visitor, 10 minutes, unless said otherwise)
Orders 40 · price quotes and order pages 600 · saving the cart 120 · forms 20, of which 6 with pictures · log in 10 per
15 minutes, and 30 wrong ones per email address · register and lost password 5 an hour, and 5 an hour per email address.
Admin security actions 20 per 15 minutes.
They count per address, so `TRUST_PROXY` must be right (see [DEPLOYMENT.md](DEPLOYMENT.md)).
