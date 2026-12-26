# Known issues and limits

Open items after the hardening work. Severity: **M** could cost money or data, **L** smaller. Fixed defects are in
[QA_TEST_REPORT.md](QA_TEST_REPORT.md).

## Not yet proven (the biggest risk)

The app has not run against a real database, Razorpay, mail service, host, browser or phone in this round. See
[RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md).

## Design limits

| # | Sev | Limit | What to do |
|---|---|---|---|
| K1 | M | Only one server instance: rate limits and timers live in memory | keep one instance; move both to Redis and a worker before scaling |
| K2 | M | No multi-document transactions; a crash mid-order is tidied by the 5-minute repair job | keep the job running; consider transactions on a replica set |
| K3 | M | One failed payment attempt frees the stock while the payment window is still open; a later success on sold-out stock ends "on hold" | decide: keep the hold until expiry |
| K4 | M | After restoring a backup, invoice numbers issued later can repeat | follow [BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md) |
| K5 | L | No idempotency key on placing an order: a retried request can make two cash-on-delivery orders | add one if duplicates show up |
| K6 | L | Razorpay webhook events are not recorded by id (the handlers are safe to repeat) | add a ledger if auditing needs it |
| K7 | L | A failed email is logged, not retried | watch the log; add a queue |
| K8 | L | The Compose MongoDB has no password (no open port) | use a managed database with a login |

## Security and abuse

| # | Sev | Issue | What to do |
|---|---|---|---|
| K9 | M | Two-step sign-in is optional until `ADMIN_MFA_REQUIRED=true` | enrol every admin, then turn it on |
| K10 | L | Cash on delivery is not confirmed by OTP | limits only slow fake orders; add OTP if needed |
| K11 | L | "Once per customer" coupons can be reused with a new email and phone | accept, or tie to OTP |
| K12 | L | Changing your email to a taken one says so (20 tries per 15 minutes) | accepted |
| K13 | L | No QR code when setting up two-step sign-in: type the key or open the `otpauth` link | add a QR library |
| K14 | L | 3 critical advisories in test-only packages (`mongodb-memory-server` 10); production has none | upgrade to 12 with the developer's tests running |
| K15 | L | No error-reporting, uptime or alerting service | choose one before go-live |

## Product and business

| # | Sev | Issue | What to do |
|---|---|---|---|
| K16 | M | HSN code is not printed; invoice series, GST wording and credit notes are not approved | accountant |
| K17 | L | Invoices print Latin and Devanagari (Hindi, Marathi) only; other Indian scripts show as boxes | add fonts if needed |
| K18 | L | Dashboard "net sales" includes unpaid cash on delivery and on-hold orders | relabel or filter |
| K19 | L | The 3D pen models are 6.5-7.3 MB each | compress (meshopt) |
| K20 | L | Page text is rendered in the browser; only titles and product data come from the server | pre-rendering if search needs it |
| K21 | L | Not built: Shiprocket, WhatsApp messages, Google Merchant feed | decide before switching ([GO-LIVE.md](GO-LIVE.md)) |
| K22 | L | Licences unclear for the 404 background image and city sounds | confirm or replace |

## Development

| # | Sev | Issue |
|---|---|---|
| K23 | L | `npm run test:qa` needs Node 22 or newer (the app itself needs 20.19) |
