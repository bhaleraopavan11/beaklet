# Incident response

Fill in before go-live:

| Role | Name | Phone |
|---|---|---|
| Decides (shop closed, rollback, telling customers) | | |
| Developer on call | | |
| Accounts: host, MongoDB, Razorpay, mail, DNS | | |

## How serious

| Level | Examples | Start |
|---|---|---|
| 1 | money wrong, customer data exposed, admin taken over, shop down | at once |
| 2 | checkout or emails broken for some customers | same day |
| 3 | cosmetic, one-off | next working day |

## First 15 minutes

1. Write down the time and what was seen. Keep screenshots.
2. Check `/api/health`, the server log (Docker: `docker compose logs --since 1h app`), and the status pages of the host,
   MongoDB and Razorpay. A customer's error can be found by its `X-Request-Id`.
3. Admin → Activity shows who changed what. Keep the logs: do not delete or restart things just to tidy up.

## Playbooks

**Shop down or health says 503.** `database: "down"` → check MongoDB (Atlas status, or `docker compose ps mongo`, disk
space). Otherwise restart the app and read the start-up log: it names missing or unsafe settings.

**Paid but the order is not marked paid.** Look up the payment in Razorpay and the webhook deliveries there. A failing
delivery usually means a wrong `RAZORPAY_WEBHOOK_SECRET` or address. The timed job does not cancel an order Razorpay
holds money for, and a payment that arrives for a closed order reopens it or puts it on hold. Never refund or re-ship
before checking.

**Refund shows "not confirmed".** Press **Check with Razorpay**. Do not refund again by hand until it says.

**Admin account taken over (or suspected).**
1. `node server/src/createAdmin.js` with a new password: it signs that admin out everywhere and resets two-step
   sign-in. Turn it on again, then set `ADMIN_MFA_REQUIRED=true`.
2. Empty the `sessions` collection to sign everyone out.
3. Read Activity for refunds, price, coupon and settings changes and exports; check refunds in Razorpay.

**A secret leaked** (Git, chat, screenshot). Replace it at the provider, then in the settings, and restart:
Razorpay key and webhook secret (both sides), SMTP password, database password, WooCommerce key. For
`MFA_SECRET_KEY`, admins set up their authenticator again.

**Customer data exposed.** Stop the leak, keep the logs, and get legal advice straight away: Indian rules require
some incidents to be reported to CERT-In within hours, and the data protection law requires telling the Board and the
people affected about personal data breaches.

**Flood of fake cash-on-delivery orders.** Admin → Settings: untick **Allow cash on delivery**, then cancel the fake
orders so their stock is released. Add bot protection at the proxy.

**Too many "Too many requests" from real customers.** `TRUST_PROXY` is probably wrong ([DEPLOYMENT.md](DEPLOYMENT.md)).

## Afterwards

Write what happened, when, who was affected, the cause, and the fix. Add a test for the cause, and update this file.

## What is not set up yet

No uptime monitor, alerting or error-reporting service is configured. Until then, incidents are noticed by people.
