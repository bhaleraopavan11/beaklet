# Production handover

## Where things stand (26 Dec 2026)

**Not ready for production yet.** The code passes its offline checks, lint and build, but in this round it has
not run against a real database, Razorpay, mail service, host or browser, and the 108 developer tests have not
been run since the hardening changes. Status of every gate: [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md).
beaklet.com is still WordPress and must stay untouched until the switch.

**Code:** branch `engineering/production-readiness`; `main` is the code as received. Nothing has been pushed.
Commits are authored as the placeholder `engineering@beaklet.invalid`; re-author them if the company requires it.

**What changed** (details in [QA_TEST_REPORT.md](QA_TEST_REPORT.md) and [SECURITY_AUDIT.md](SECURITY_AUDIT.md)):
- Defects BUG-001 to BUG-012 fixed; BUG-013 (test-only packages) open.
- Two-step sign-in for admins, 12-hour admin sessions, an activity log, stronger password hashing.
- Unpaid orders are checked with Razorpay before they are cancelled.
- Start-up settings check, health and readiness, clean shutdown, structured logs, backup scripts, CI workflow.

**People will notice:** admins sign in again every 12 hours; changing an email or password emails the old
address; names and addresses containing web addresses are refused.

## First hour

1. `npm ci`, then `npm run lint`, `npm test`, `npm run test:qa` (Node 22+) and `npm run build`. **Do this first:**
   the server tests could not run where the changes were made.
2. `npm run dev`, open http://localhost:5173 and http://localhost:5173/admin
   (test logins: `server/src/data/devAccounts.js`).
3. Read [API.md](API.md), then the files that hold the rules: `server/src/lib/pricing.js`, `orderService.js`,
   `refunds.js`, `auth.js`, `mfa.js`.

## Access needed from Clotite

| Permission | Why | Service | Read-only enough? | What will be done | Can it affect production? |
|---|---|---|---|---|---|
| Write access to `Official-Clotite/beaklet-website`, with `workflow` permission | review and CI | GitHub | no | push the engineering branch, open a pull request; never push to `main` | only if a host deploys from that repository: confirm it does not |
| Deploy rights on a trial host | run the shop | hosting | no | deploy, set settings, restart | no, if separate from beaklet.com |
| **Test-mode** key, secret and webhook secret | prove payments and refunds | Razorpay | no | test orders and refunds, one webhook | no real money moves |
| A staging cluster and a `readWrite` user | database, backups, restore drill | MongoDB Atlas | no | create test data, restore | no |
| A test SMTP account | order emails, password links | mail provider | no | send to test inboxes | no |
| Add a trial sub-domain, SPF and DKIM records | trial address, mail delivery | DNS | no | add records only; never touch MX | **yes**: a mistake can break the live site or company mail |
| A WooCommerce REST key, permission **Read** | copy customers, orders, reviews | WooCommerce | **yes** | export once on trial, once at go-live | only reads; run off-peak, delete the key afterwards |
| An uptime and error-monitoring account | alerts | monitoring | no | add checks | no |

Later, at go-live only and done by the owner: live Razorpay keys and webhook, and the DNS switch.
Type secrets into the host's settings page. Never into the code, a chat or an issue.

## Do in this order

1. Run the checks above; push the branch and open a pull request so CI runs.
2. Put it on a trial address, protected by a password ([DEPLOYMENT.md](DEPLOYMENT.md)).
3. **Payments with test keys**, every step in [PAYMENTS.md](PAYMENTS.md). Only a pretend Razorpay has been used.
4. **Emails**: every one arrives and does not land in spam.
5. A backup and a **restore drill** ([BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md)).
6. A trial import, and compare the counts with WooCommerce ([IMPORT.md](IMPORT.md)).
7. The list in [TESTING.md](TESTING.md) on a real iPhone and a real Android phone; browser journeys and load test.
8. Every admin turns on two-step sign-in, then set `ADMIN_MFA_REQUIRED=true`.
9. [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md), then [GO-LIVE.md](GO-LIVE.md).

## What the old shop has and this one does not

| | Situation | Suggestion |
|---|---|---|
| Shiprocket | plugin installed on the old site but switched off | type courier and tracking number in admin; connect later |
| WhatsApp messages about orders | a plugin does this on the old site | not rebuilt; needs a WhatsApp Business provider |
| Google Merchant product feed | a plugin makes it | not rebuilt; it stops at the switch |
| Page editing (Elementor) and the blog tools | | texts are in `client/src/content/` and the page files; a change needs a developer |
| Statistics | ids are known but switched off | set them in `.env`, check the privacy policy |

## Different from the old shop on purpose

- The live checkout can show ₹3,753.01 where this one shows ₹3,753.00: WooCommerce rounds the GST and adds it back.
- The gift box asks for the nib of each pen, and has room for a gift note.
- Reviews are approved before they show. "Verified" needs a signed-in buyer with a completed order for that product.
- Return photos are accepted only with a matching order number and email.

## Known limits

See [KNOWN_ISSUES.md](KNOWN_ISSUES.md). The ones to remember: **one running copy only**; cash on delivery is not
confirmed by a code; product pages load a 3D pen of about 6.7 MB; the films are the old site's 1080p files.

## Questions for people, not for code

- **Accountant**: the invoice number series (`BKL-000001…`), the HSN code (none is printed), the GST wording, and
  what a credit note for a refund must look like.
- **Licences**: `client/public/media/img/bg-404.png` came with the paid WordPress theme, and the city sounds in
  `client/public/media/audio/` came from the live site. Confirm Clotite may use them here, or replace them.

## Documents

| Document | For |
|---|---|
| [API](API.md), [PAYMENTS](PAYMENTS.md), [IMPORT](IMPORT.md), [PORTING](PORTING.md), [REVIEW](REVIEW.md) | how it works |
| [DEPLOYMENT](DEPLOYMENT.md), [ENVIRONMENT_VARIABLES](ENVIRONMENT_VARIABLES.md), [GO-LIVE](GO-LIVE.md) | running it |
| [BACKUP_AND_RECOVERY](BACKUP_AND_RECOVERY.md), [ROLLBACK](ROLLBACK.md), [INCIDENT_RESPONSE](INCIDENT_RESPONSE.md) | when something goes wrong |
| [TESTING](TESTING.md), [QA_TEST_REPORT](QA_TEST_REPORT.md), [SECURITY_AUDIT](SECURITY_AUDIT.md), [KNOWN_ISSUES](KNOWN_ISSUES.md), [RELEASE_CHECKLIST](RELEASE_CHECKLIST.md) | is it safe to release |
