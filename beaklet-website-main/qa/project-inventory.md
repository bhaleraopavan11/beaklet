# Project inventory

## Architecture
| Layer | What is used |
|---|---|
| Frontend | React 18, Vite 6, React Router 7 (client-side rendering), GSAP, `model-viewer` for 3D pens. Admin screen at `/admin` in the same app |
| Backend | Node (20.19+), Express 4, ES modules; one process serves API, uploads, SEO tags and the built site |
| Database | MongoDB via Mongoose 9; no transactions, consistency from single conditional updates and unique indexes |
| Sign-in | Random session token in an httpOnly, SameSite=Lax cookie (only its SHA-256 stored); scrypt passwords; emailed one-time links |
| Authorisation | `requireUser` / `requireAdminUser`; guest orders need a secret token |
| Payments | Razorpay REST API (order, verify, capture, refund, webhook) and cash on delivery |
| Email | nodemailer over SMTP; without it, emails are logged and stored |
| Files | Local disk `UPLOAD_DIR`: product pictures public, return photos private |
| Analytics | GA4, Clarity, Meta Pixel: off unless ids are set, never started on private addresses |
| Deployment | Dockerfile (non-root) and Compose with MongoDB 7; one instance only (timers and rate limits are in memory) |
| Tests | 108 server tests (`node --test`), no browser tests, no CI workflow |
| Migration | WooCommerce importer (REST or JSON files), dry run and write modes |

## Feature inventory
Status: **Implemented** = present in code (not proven at run time unless listed in *Checked*).

| Feature | Status | Checked by |
|---|---|---|
| Home, shop, product pages, search, filters, sort, compare, wishlist | Implemented | Not verified (no browser) |
| Cart | Implemented | Offline: gift box bookkeeping |
| Gift box (2-6 different pens, wrap, note, several boxes) | Implemented | Offline: client removal rules, limits match server |
| Server-side pricing, GST (CGST+SGST / IGST), free shipping | Implemented | Code review; developer tests not run |
| Coupons BEAKLET10, DOUL15 (DOUL10 switched off, same group) | Implemented | Code review |
| Checkout, cash on delivery, pre-orders | Implemented | Offline: validation, client flow |
| Razorpay payments | Implemented | Blocked (no test keys); signatures and client flow tested offline |
| Refunds (full, partial, check, failed) | Implemented | Code review; not run |
| Invoices (PDF) | Partially implemented (no Devanagari, no HSN) | Code review |
| Register, login, lost password, remember me | Implemented | Offline: password hashing, redirect check |
| Account: orders, addresses, details | Implemented | Code review |
| Reviews with approval and "verified" mark | Implemented | Code review |
| Contact, return requests with photos, newsletter | Implemented | Code review |
| Legal pages, FAQ, 404 | Implemented | Offline: internal links resolve |
| Emails (order, payment, account, cart reminder, stock, forms) | Implemented | Offline: rendering and escaping; delivery blocked (no SMTP) |
| Abandoned-cart reminders and unsubscribe | Implemented | Code review |
| Admin: dashboard, orders, products, stock, uploads, coupons, customers, reviews, messages, subscribers, carts, settings, exports | Implemented | Code review; access matrix test written |
| SEO: titles, sitemap, robots, redirects, structured data | Implemented | Offline: escaping, availability, noindex |
| WooCommerce importer | Implemented | Offline: converters; real data blocked |
| Health check | Partially implemented (BUG-002) | Code review |
| Docker | Not verified (Docker not installed) | - |
| CI workflow | Missing | - |
| Shiprocket, WhatsApp messages, Google Merchant feed, page editor/blog | Missing (documented in handover) | - |
| Admin two-factor, audit log | Missing / partial | - |

The API inventory is in [api-testing/api-inventory.md](api-testing/api-inventory.md).
