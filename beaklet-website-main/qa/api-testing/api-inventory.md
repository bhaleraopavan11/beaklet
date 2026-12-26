# API inventory

Base `/api`, JSON unless noted. Every POST/PUT/PATCH/DELETE must pass the same-origin check (webhook excepted). Errors: `{ error, fields? }`. Responses are described in [docs/API.md](../../docs/API.md). Rate limits are per visitor per 10 minutes unless noted.

"Test" lists the server test (written, **not run here**) or offline check that targets the endpoint. The developer's own tests also cover most of these (not run here).

## Public
| Method and path | Purpose | Access | Request and validation | Database | Test |
|---|---|---|---|---|---|
| GET `/health` | liveness | open | - | none (BUG-002) | API-HEALTH-01 |
| GET `/config` | checkout settings, public ids | open | - | read Setting | - |
| GET `/products`, `/products/:slug` | catalogue | open (admin sees drafts) | `type` as text | read Product | API-DATA-01, API-INJ-01 |
| GET/POST `/products/:slug/reviews` | list / submit review | open | name, email, rating 1-5, text, honeypot; 5 per 15 min | Review | SEO-01 |
| POST `/orders/quote` | price the cart | open | up to 50 lines, qty 1-500, box rules; 600 | read Product, Coupon, Order | API-INJ-01 |
| POST `/orders` | place order | open | address, email, payment method, coupon; 40 | Order, CouponClaim, Product, Counter; Razorpay | VAL-01..04, INV-RACE-01, COUPON-RACE-01, COD-RACE-01, API-RATE-01 |
| POST `/orders/:number/verify` | confirm payment | order token/owner/admin + HMAC | ids and signature | Order | PAY-SIG-*, PAY-OWN-01 |
| GET `/orders/:number`, `.../invoice.pdf` | view order, invoice | token/owner/admin | token | read (invoice may assign number) | API-IDOR-01 |
| POST `/webhooks/razorpay` | Razorpay events | HMAC of raw body | 200 kB | Order, Product, refunds | PAY-SIG-03, PAY-WEBHOOK-01, PAY-RACE-02 |
| POST `/carts/capture` | save cart for reminder | open | email, known products; 120 | AbandonedCart | - |
| GET `/carts/restore/:token`, `/carts/unsubscribe/:token` | email links | token | - | AbandonedCart | LOG-01 |
| POST `/subscribe` | newsletter | open | email, honeypot; 20 | Subscriber | - |
| POST `/messages` | contact / return (multipart) | open; photos need order + email | up to 4 images of 5 MB, type checked by content; 20 (6 with photos) | Message, disk | - |

## Sign-in and account
| Method and path | Access | Validation and limits | Database | Test |
|---|---|---|---|---|
| POST `/auth/register` | open | email; 5 per hour per IP and per email | User, LoginLink | - |
| POST `/auth/login` | open | 10 per 15 min per IP, 30 failures per email | Session | API-HDR-01 |
| POST `/auth/logout`, GET `/auth/me` | session | - | Session | - |
| POST `/auth/forgot`, `/auth/reset` | open / one-time link | 5 per hour / 10 per 15 min | LoginLink, User, Session | - |
| GET `/account/orders` | customer | own orders | Order | - |
| GET/PUT `/account/addresses` | customer | field checks | User | - |
| PUT `/account/details` | customer | current password for email/password; 20 per 15 min | User, Session | API-AUTH-01 |

## Admin (`/admin`, admin role only: test API-ADMIN-01)
| Method and path | Purpose |
|---|---|
| GET `/summary` | sales, status counts, low stock |
| GET `/orders`, `/orders/:number`, `/orders/export.csv` | list, view, export (CSV-01) |
| PATCH `/orders/:number` | status, tracking (REL-ADMIN-01, REL-CRASH-01) |
| POST `/orders/:number/notes`, `/refund`, `/refunds/:refundId/check` | notes, refunds (PAY-RACE-01) |
| GET/POST `/products`, GET/PUT/DELETE `/products/:id`, POST `/uploads` | catalogue (ADM-VAL-*) |
| GET/POST `/coupons`, PUT/DELETE `/coupons/:id` | coupons |
| GET `/customers`, `/customers/:id` | customers |
| GET `/reviews`, PATCH/DELETE `/reviews/:id` | moderation |
| GET `/messages`, PATCH/DELETE `/messages/:id`, GET `/messages/:id/photos/:index` | forms and private photos |
| GET `/subscribers`, `/subscribers/export.csv`, `/carts` | lists |
| GET/PUT `/settings` | store settings |

## Outside `/api`
`/uploads/*` (product pictures only), `/robots.txt`, `/sitemap.xml`, old WordPress redirects, and the React pages in production.
