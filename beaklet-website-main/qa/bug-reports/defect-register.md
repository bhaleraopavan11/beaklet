# Defect register

Version tested: `beaklet-website-main.zip` (app version 0.2.0), 24 Dec 2026. No application code was changed in that round.

**Since then** the defects were fixed on branch `engineering/production-readiness`; each "Retest result" below says how it was checked. Line numbers refer to the code as received.

**Environments:** *Offline*: Node 24.21.0 on Windows, no server, no installed packages (real source modules, stubbed browser and Razorpay). *Code*: confirmed by reading the source; a server test is written but has not run.

| ID | Severity | Priority | Title | Evidence |
|---|---|---|---|---|
| BUG-001 | MEDIUM | P1 | Shop emails can carry clickable links chosen by anyone | Offline test failed |
| BUG-002 | MEDIUM | P2 | Health check says OK while the database is down | Code |
| BUG-003 | MEDIUM | P2 | A database hiccup during a background email can crash the server | Code |
| BUG-004 | LOW | P2 | 100%-off online order shows an error after it was placed | Offline test failed |
| BUG-005 | LOW | P2 | Phone number without any digits is accepted | Offline test failed |
| BUG-006 | LOW | P3 | Admin API saves a blank price as ₹0 | Offline test failed |
| BUG-007 | LOW | P2 | Thank-you page says "received" for cancelled, failed or refunded orders | Code |
| BUG-008 | LOW | P2 | No unpaid warning: an unpaid online order can be processed and completed | Code |
| BUG-009 | LOW | P3 | A refused status change still saves the tracking details | Code |
| BUG-010 | LOW | P3 | Invoice PDF cannot print Hindi or Marathi text | Code |
| BUG-011 | LOW | P3 | Imported orders paid through other gateways are labelled Razorpay | Code |
| BUG-012 | LOW | P2 | Docs say GitHub checks every pull request; no workflow exists | Inspection |
| BUG-013 | LOW | P3 | Test-only packages have critical advisories | `npm audit` |

No CRITICAL or HIGH defect was found. Dynamic testing was mostly blocked, so this is **not** evidence that none exist.

---

## BUG-001: Shop emails can carry clickable links chosen by anyone
- **Severity / priority:** MEDIUM / P1
- **Component:** [orderInput.js](../../server/src/lib/orderInput.js) line 14, [templates.js](../../server/src/emails/templates.js) line 19
- **Environment:** Offline
- **Preconditions:** none; no sign-in needed (cash on delivery)
- **Steps:** place a COD order using someone else's email, first name `Visit evil-name.com`, note `Claim your refund at evil-refund.com/claim`.
- **Expected:** neither address reaches the customer email.
- **Actual:** both are in the "order received" email. Only `://` and `www.` are filtered. Mail apps make bare domains clickable.
- **Evidence:** `[MAIL-03]` in [04-offline-tests.log](../logs/04-offline-tests.log)
- **Business impact:** phishing sent from Beaklet's own address; damage to trust and email deliverability.
- **Security impact:** content injection into outgoing mail. Limited by the order limits (40 per 10 minutes per address, 3 open COD orders per email or phone per day).
- **Fix:** also reject or remove `name.tld` patterns in names and address lines, and leave free-text notes out of customer emails.
- **Retest:** `node --test qa/automation/pure/output-privacy.test.mjs`; MAIL-03 passes.
- **Retest result:** PASS (MAIL-02, MAIL-03, VAL-05)

## BUG-002: Health check says OK while the database is down
- **Severity / priority:** MEDIUM / P2
- **Component:** [app.js](../../server/src/app.js) line 70; also used by the Docker `HEALTHCHECK`
- **Environment:** Code
- **Preconditions:** server running, database unreachable
- **Steps:** stop MongoDB, then `GET /api/health`.
- **Expected:** a non-200 answer (for example 503).
- **Actual:** `200 {"ok":true}`; the route never looks at the database.
- **Evidence:** source; server test `[API-HEALTH-01]` written, not run.
- **Business impact:** uptime monitoring stays green while nobody can order.
- **Security impact:** none.
- **Fix:** return 503 unless `mongoose.connection.readyState === 1` (optionally ping).
- **Retest:** `API-HEALTH-01`.
- **Retest result:** PASS in-process with a stand-in connection (OPS-BUG002, OPS-04); not against a real database

## BUG-003: A database hiccup during a background email can crash the server
- **Severity / priority:** MEDIUM / P2
- **Component:** `mailCustomer` / `mailShop` in [orderViews.js](../../server/src/lib/orderViews.js) lines 60-66, called with `void` in [orderService.js](../../server/src/lib/orderService.js) (lines 55, 57, 135, 168, 305-316) and [refunds.js](../../server/src/lib/refunds.js) (45, 143)
- **Environment:** Code
- **Preconditions:** a database error while an order email is being prepared
- **Steps:** make `Order.updateOne` fail once, then mark an order completed in admin.
- **Expected:** the error is logged; the server keeps running.
- **Actual:** `mailCustomer` writes to the database outside any `try`; the rejected promise is unhandled, and Node ends the process by default. There is no process-level handler.
- **Evidence:** source; server test `[REL-CRASH-01]` written, not run.
- **Business impact:** the single server instance restarts (or stays down without a process manager); requests in flight are lost.
- **Security impact:** availability.
- **Fix:** catch errors inside `mailCustomer` and `mailShop`.
- **Retest:** `REL-CRASH-01`.
- **Retest result:** PASS (REL-BUG003)

## BUG-004: 100%-off online order shows an error after it was placed
- **Severity / priority:** LOW / P2 (P1 before creating any 100% coupon; admin allows 1-100%)
- **Component:** [payOrder.js](../../client/src/components/checkout/payOrder.js) line 71
- **Environment:** Offline
- **Preconditions:** a 100% coupon, no gift wrap, "Pay by Razorpay" selected
- **Steps:** apply the coupon and press Place Order.
- **Expected:** the thank-you page.
- **Actual:** "Online payment is not available right now…", although the server has already confirmed the order and used the coupon. A second try is refused with "already used".
- **Evidence:** `[PAY-UI-04]` in [04-offline-tests.log](../logs/04-offline-tests.log)
- **Business impact:** confused customers, duplicate cash-on-delivery orders, support load.
- **Security impact:** none.
- **Fix:** treat an answer without `razorpay` and a confirmed status as placed.
- **Retest:** `PAY-UI-04`.
- **Retest result:** PASS (PAY-UI-04)

## BUG-005: Phone number without any digits is accepted
- **Severity / priority:** LOW / P2
- **Component:** [orderInput.js](../../server/src/lib/orderInput.js) line 36
- **Environment:** Offline
- **Preconditions:** none
- **Steps:** check out with phone `----------`.
- **Expected:** "Please enter a valid phone number."
- **Actual:** accepted; the digits used for the COD limit are empty.
- **Evidence:** `[VAL-04]`
- **Business impact:** COD parcels nobody can phone about.
- **Security impact:** none significant.
- **Fix:** require at least 10 digits after removing spaces, hyphens and `+`.
- **Retest:** `VAL-04`.
- **Retest result:** PASS (VAL-04)

## BUG-006: Admin API saves a blank price as ₹0
- **Severity / priority:** LOW / P3
- **Component:** [productInput.js](../../server/src/lib/productInput.js) line 43
- **Environment:** Offline
- **Preconditions:** admin session, direct API call (the admin screen validates the price itself)
- **Steps:** `PUT /api/admin/products/:id` with `{"pricePaise":"   "}` (also `[]` or `false`).
- **Expected:** 400.
- **Actual:** accepted as price 0.
- **Evidence:** `[ADM-VAL-03]`
- **Business impact:** a product could be given away by a faulty script or integration.
- **Security impact:** needs admin rights.
- **Fix:** accept only real numbers or digit strings.
- **Retest:** `ADM-VAL-03`.
- **Retest result:** PASS (ADM-VAL-03)

## BUG-007: Thank-you page says "received" for cancelled, failed or refunded orders
- **Severity / priority:** LOW / P2
- **Component:** [OrderPlaced.jsx](../../client/src/pages/OrderPlaced.jsx) lines 35 and 53
- **Environment:** Code
- **Preconditions:** a cancelled, failed or refunded order and its email link
- **Steps:** open the order link.
- **Expected:** a heading and message matching the status.
- **Actual:** "Order received. Thank you. Your order has been received." Only `pending` is handled. The invoice link is also offered when there is no invoice, which answers with an error.
- **Evidence:** source
- **Business impact:** customers believe a cancelled order is on its way.
- **Security impact:** none.
- **Fix:** message per status; show the invoice link only when `invoiceNumber` exists.
- **Retest:** open one order of each status.
- **Retest result:** PASS for cancelled, failed, refunded and processing (UI-04, rendered without a browser)

## BUG-008: An unpaid online order can be processed and completed without warning
- **Severity / priority:** LOW / P2
- **Component:** [Order.jsx](../../client/src/admin/pages/Order.jsx) line 120, [OrderActions.jsx](../../client/src/admin/pages/OrderActions.jsx) line 10, `NEXT_STATUSES` in [orderService.js](../../server/src/lib/orderService.js)
- **Environment:** Code
- **Preconditions:** an online order in "pending"
- **Steps:** in admin, change it to Processing, then Completed.
- **Expected:** a clear "not paid" mark and a confirmation.
- **Actual:** allowed silently; the customer is emailed that the order is being processed. The only hint is that no "Payment received" line appears in the history.
- **Evidence:** source
- **Business impact:** goods shipped without payment.
- **Security impact:** none (admin action).
- **Fix:** show Paid / Not paid on the order and confirm before moving an unpaid online order.
- **Retest:** manual, in admin.
- **Retest result:** PASS (UI-05, rendered without a browser); "Paid / Not paid" wording not checked by eye

## BUG-009: A refused status change still saves the tracking details
- **Severity / priority:** LOW / P3
- **Component:** [admin/orders.js](../../server/src/routes/admin/orders.js) lines 64-66
- **Environment:** Code
- **Preconditions:** a completed order
- **Steps:** `PATCH` with `{"status":"processing","trackingNumber":"QA123"}`.
- **Expected:** 400 and nothing saved.
- **Actual:** 400, but the tracking number is saved.
- **Evidence:** source; `[REL-ADMIN-01]` written, not run.
- **Business impact:** admin believes nothing changed.
- **Security impact:** none.
- **Fix:** check the status move before writing anything.
- **Retest:** `REL-ADMIN-01`.
- **Retest result:** PASS (ADMIN-BUG009)

## BUG-010: Invoice PDF cannot print Hindi or Marathi text
- **Severity / priority:** LOW / P3
- **Component:** [invoice.js](../../server/src/lib/invoice.js) (built-in Helvetica)
- **Environment:** Code (high confidence: the PDF's built-in fonts only cover Latin characters). Not rendered.
- **Preconditions:** a name or address typed in Devanagari (checkout accepts it)
- **Steps:** download the invoice.
- **Expected:** readable text.
- **Actual:** expected to be garbled.
- **Evidence:** source
- **Business impact:** unreadable customer details on a tax invoice.
- **Security impact:** none.
- **Fix:** embed a Unicode font that covers Devanagari.
- **Retest:** place an order with a Devanagari name and open the invoice.
- **Retest result:** PASS (INV-FONT-01/02; a rendered test invoice was checked by eye)

## BUG-011: Imported orders paid through other gateways are labelled Razorpay
- **Severity / priority:** LOW / P3
- **Component:** [import/orders.js](../../server/src/import/orders.js) line 114
- **Environment:** Code
- **Preconditions:** a WooCommerce order paid by something other than COD or Razorpay
- **Steps:** import it, then open its invoice.
- **Expected:** the real payment method.
- **Actual:** every non-COD method becomes `razorpay`; the invoice says "Online (Razorpay)".
- **Evidence:** source
- **Business impact:** wrong invoices and reconciliation.
- **Security impact:** none (refunds stay manual without a `pay_` id).
- **Fix:** keep the original method name for display.
- **Retest:** import a sample with another method.
- **Retest result:** PASS (MIG-BUG011)

## BUG-012: Docs say GitHub checks every pull request; no workflow exists
- **Severity / priority:** LOW / P2
- **Component:** [TESTING.md](../../docs/TESTING.md) line 3 (compare [PRODUCTION_HANDOVER.md](../../docs/PRODUCTION_HANDOVER.md), then `HANDOVER.md`)
- **Environment:** Inspection
- **Preconditions:** none
- **Steps:** look for `.github/workflows`.
- **Expected:** a workflow running lint, tests and build.
- **Actual:** none.
- **Evidence:** no `.github` folder in the delivered files
- **Business impact:** broken code can be merged unnoticed.
- **Security impact:** no automated dependency or test gate.
- **Fix:** add the workflow or correct the document.
- **Retest:** open a pull request and see the checks run.
- **Retest result:** workflow added; NOT TESTED on GitHub

## BUG-013: Test-only packages have critical advisories
- **Severity / priority:** LOW / P3
- **Component:** `mongodb-memory-server` 10.4.3 and its `mongodb` 6.22.0 (dev dependency)
- **Environment:** `npm audit` against the lockfile
- **Preconditions:** none
- **Steps:** `npm audit --package-lock-only`
- **Expected:** no advisories.
- **Actual:** 3 critical (developer tooling only). `--omit=dev`: **0**. The Docker image omits dev packages.
- **Evidence:** [02-npm-audit.log](../logs/02-npm-audit.log), [03-npm-audit-prod.log](../logs/03-npm-audit-prod.log)
- **Business impact:** developer machines and CI only.
- **Security impact:** not shipped to production.
- **Fix:** upgrade to `mongodb-memory-server` 12 (breaking change; needs developer approval).
- **Retest:** `npm audit`.
- **Retest result:** OPEN. Production packages 0; test-only packages still 3 critical

---

## Informational (recommendations, not defects)
Items 1, 2, 3, 4, 5, 6 and 10 were since implemented.

1. No email to the old address after an email or password change.
2. No audit log for price, stock, coupon or settings changes, or message deletion (refunds and order notes are recorded).
3. No two-factor sign-in for admin.
4. The login page's `redirect_to` check lets tab and newline tricks through. React Router 7.18.8 blocks them ([05-login-redirect.log](../logs/05-login-redirect.log)); tighten it anyway.
5. No graceful shutdown on stop or redeploy.
6. `Order.wpId` has no index or unique rule (slow large imports).
7. "Once per customer" coupons can be reused with a new email and phone.
8. One failed payment attempt releases stock and coupon while the payment window is still open; a later success on sold-out stock ends "on hold".
9. 3D pen models are 6.5-7.3 MB each.
10. Password hashing uses Node's default scrypt cost, below current OWASP advice.
11. Dashboard "net sales" includes cash-on-delivery money not yet collected and on-hold orders.
