# Test cases

## Executed offline: 42 (38 PASS, 4 FAIL)
Evidence: [04-offline-tests.log](../logs/04-offline-tests.log)

| IDs | Checks | Status |
|---|---|---|
| PAY-SIG-01..04 | payment and webhook signatures, forged values, raw bytes, missing secret | PASS |
| PAY-UI-01..03 | client payment flow: verify, closed window reuses the order, COD | PASS |
| PAY-UI-04 | 100%-off online order | **FAIL** (BUG-004) |
| VAL-01..03 | checkout validation and unwanted fields | PASS |
| VAL-04 | phone without digits | **FAIL** (BUG-005) |
| ADM-VAL-01..02 | product field allow-list, negative values | PASS |
| ADM-VAL-03 | blank price | **FAIL** (BUG-006) |
| AUTH-PW-01..02 | salted scrypt, length limits | PASS |
| ADM-FMT-01, GIFT-01, PAR-01..02 | money entry, gift box removal, client and server constants agree | PASS |
| LOG-01, CSV-01, MAIL-01..02 | private links hidden in logs, formula injection, email escaping, web links removed | PASS |
| MAIL-03 | bare domains in emails | **FAIL** (BUG-001) |
| SEO-01..03 | escaping, availability, private pages not indexed | PASS |
| PRIV-01 | analytics not loaded on private order link | PASS |
| MIG-01..05 | importer money, state, date, text and address conversion | PASS |
| FE-ASSET-01, FE-LINK-01 | 48 media references plus catalogue files exist; 73 internal links have a page | PASS |
| A11Y-01..02 | 30 images have alt text; language set, zoom allowed | PASS |
| SEC-SECRET-01..02 | no committed live keys or passwords; secrets and uploads ignored | PASS |
| BASE-SYN-01 | every server file parses | PASS |

## Other executed checks
| ID | Check | Status | Evidence |
|---|---|---|---|
| SEC-REDIR-01 | crafted login links cannot leave the site (real React Router 7.18.8) | PASS | [05-login-redirect.log](../logs/05-login-redirect.log) |
| DEP-01 | production dependency audit | PASS (0) | [03-npm-audit-prod.log](../logs/03-npm-audit-prod.log) |
| DEP-02 | full dependency audit | FAIL (BUG-013, dev only) | [02-npm-audit.log](../logs/02-npm-audit.log) |
| QA-01 | application files unchanged by QA (434 files) | PASS | [07-app-files-unchanged.log](../logs/07-app-files-unchanged.log) |

## Written, NOT TESTED (18)
[qa-server.test.mjs](../automation/api/qa-server.test.mjs): API-ADMIN-01, API-AUTH-01, API-IDOR-01, API-DATA-01, API-HDR-01, API-ERR-01, API-INJ-01, API-RATE-01, INV-RACE-01, COUPON-RACE-01, COD-RACE-01, PAY-RACE-01, PAY-RACE-02, PAY-WEBHOOK-01, PAY-OWN-01, REL-ADMIN-01, REL-CRASH-01, API-HEALTH-01. Syntax-checked only. REL-ADMIN-01, REL-CRASH-01 and API-HEALTH-01 are expected to fail (BUG-009, 003, 002).

## Blocked or not tested
| Area | Status | Needs |
|---|---|---|
| `npm ci` | FAIL in sandbox ([01-npm-ci.log](../logs/01-npm-ci.log)) | a normal terminal |
| Developer tests (108), lint, build | BLOCKED | `npm ci` |
| Docker build and Compose | BLOCKED | Docker |
| Razorpay sandbox: UPI, card, failed, pending, refunds, webhooks | BLOCKED | test keys and staging URL |
| Email delivery, SPF/DKIM | BLOCKED | SMTP test account |
| Atlas users, network, TLS, backups, restore drill | BLOCKED | Atlas staging access |
| Browsers and devices, visual comparison, screen reader, contrast | BLOCKED | staging URL |
| Load and performance | BLOCKED | authorised staging |
| Real WooCommerce import | BLOCKED | read-only key or sanitised export |
