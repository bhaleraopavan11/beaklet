# Beaklet production readiness report

24 December 2026 · version 0.2.0 · independent QA, testing only

## Verdict: NO-GO
Not because a Critical or High defect was found (none so far), but because payments, database protection, backups and the running application are **unverified**.

## Executive summary
- The server code is careful where money is concerned: prices are worked out on the server, payments are verified, and stock, coupons and refunds are protected against double counting.
- 13 defects: **0 Critical, 0 High, 3 Medium, 10 Low** ([register](../bug-reports/defect-register.md)).
- Fix first: links injected into shop emails (BUG-001), health check blind to the database (BUG-002), possible crash from background emails (BUG-003).
- 42 offline checks ran (38 pass, 4 fail). 18 server tests are written but not run; the developer's 108 tests, lint and build could not run.

## Coverage
| Area | Level reached |
|---|---|
| Server logic, payments, sign-in, admin, importer | code inspection plus offline tests of parts |
| Running application, API, database | **not executed** |
| Browser, devices, performance, real Razorpay, email, Atlas, Docker, real import | **blocked** |

## To unblock
1. In a normal terminal (outside the AI sandbox) run [run-full-checks.cmd](../automation/run-full-checks.cmd): install, lint, developer tests, build and QA tests. It uses a temporary database and a pretend Razorpay.
2. Then provide, for staging only: Razorpay **test** keys and webhook secret, a staging URL, an admin test account, SMTP test account, Atlas staging access, a sanitised WooCommerce export or read-only key, and hosting/monitoring view access. Put secrets in `.env` or host settings, never in chat or Git.

## Email and integrations
Templates render and escape correctly (MAIL-01, 02); BUG-001 applies. Sending never throws into orders, but see BUG-003. Delivery, retries (there are **none**: a failed email is only logged), SPF and DKIM are untested. Razorpay: see [payment report](../payment-testing/payment-report.md). Analytics are off unless ids are set.

## Docker and infrastructure (inspection only)
Good: two-stage build, non-root user, `tini`, database not published, app bound to localhost. Gaps: health check ignores the database, no backup job, MongoDB without authentication inside the network, `TRUST_PROXY` must be set, one instance only, no graceful shutdown.

## Dependency audit
Production packages: **0** known vulnerabilities. Development tooling: 3 critical advisories (BUG-013).

## Automated testing
Existing: 108 server tests, no browser tests, no CI. Added: [offline tests](../automation/pure), [server tests](../automation/api), [redirect check](../automation/verify/login-redirect.mjs), [unchanged-files check](../automation/verify/unchanged.mjs). Next: Playwright journeys, k6 load, CI workflow.

## Business decisions still open
Cash-on-delivery confirmation (OTP); Shiprocket, WhatsApp and Google Merchant feed; invoice series, HSN and credit notes; coupon abuse with new emails; reminder emails to people who have not ordered (consent under Indian data-protection law); statistics and privacy policy; licence for the 404 background and city sounds.

## Where each requested report is
| # | Report | Location |
|---|---|---|
| 1, 22, 24 | Summary, decisions, verdict | this file |
| 2, 3 | Architecture and features | [project-inventory](../project-inventory.md) |
| 4 | Functional | [test cases](../test-cases/test-cases.md) |
| 5 | Backend and API | [API inventory](../api-testing/api-inventory.md) |
| 6, 7, 12 | Sign-in, hacking, admin | [security report](../security-audit/security-report.md) |
| 8 | Razorpay | [payment report](../payment-testing/payment-report.md) |
| 9, 10 | MongoDB, backup | [database report](../database-testing/database-report.md) |
| 11, 18, 19, 20 | Email, Docker, dependencies, automation | this file |
| 13 | Migration | [migration report](../migration-testing/migration-report.md) |
| 14, 15, 16, 17 | SEO, accessibility, performance, browsers | [SEO](../seo-testing/seo-report.md), [accessibility](../accessibility/accessibility-report.md), [performance](../performance-testing/performance-report.md), [browsers](../browser-testing/browser-report.md) |
| 21 | Defects | [register](../bug-reports/defect-register.md) |
| 23 | Release checklist | [checklist](checklist.md) |
