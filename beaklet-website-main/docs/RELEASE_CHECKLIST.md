# Release checklist

**Verdict on 26 Dec 2026: NO-GO.** A release needs every gate **PASS** or **NOT APPLICABLE**, or a written
acceptance by the owner. Status words: PASS, FAIL, BLOCKED (needs access or a person), NOT TESTED,
NOT APPLICABLE. Re-check them for every release.

| # | Gate | Status | Evidence, or what is needed |
|---|---|---|---|
| 1 | Lint | PASS | `npm run lint` (run in a copy with flat dependencies) |
| 2 | Production build | PASS | `vite build` |
| 3 | QA offline and in-process tests | PASS | 85 of 85 |
| 4 | Screen checks without a browser | PASS | 5 of 5 (`verify/ui-smoke.mjs`) |
| 5 | Developer server tests (108) on the new code | NOT TESTED | `npm test` |
| 6 | QA server tests (18) | NOT TESTED | `npm run test:qa` |
| 7 | Browser journeys | NOT TESTED | `e2e/` |
| 8 | CI on GitHub | BLOCKED | permission to push and add workflows |
| 9 | Docker image builds and starts | BLOCKED | a machine with Docker, or CI |
| 10 | Dependency audit, production packages | PASS | 0 known |
| 11 | Dependency audit, all packages | FAIL | 3 critical in test-only packages (K14) |
| 12 | Security review of the changes | PASS | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) |
| 13 | Independent penetration test on staging | NOT TESTED | recommended before launch |
| 14 | Razorpay test mode: pay, fail, close, duplicate, refund, webhooks, lost webhook | BLOCKED | test keys and a trial address |
| 15 | Emails delivered to Gmail and Outlook; SPF, DKIM, DMARC | BLOCKED | SMTP account and DNS |
| 16 | Database secured (own user, allow-list, TLS, alerts) | BLOCKED | MongoDB access |
| 17 | Backup and restore drill | NOT TESTED | [BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md) |
| 18 | Rollback rehearsal | NOT TESTED | [ROLLBACK.md](ROLLBACK.md) |
| 19 | Real browsers, iPhone and Android | BLOCKED | a trial address and devices |
| 20 | Accessibility on staging | NOT TESTED | only static checks (alt text, language) passed |
| 21 | Load test and page speed | NOT TESTED | `qa/performance-testing/load.mjs` |
| 22 | Trial import matches WooCommerce | BLOCKED | read-only WooCommerce key |
| 23 | Monitoring and alerts | NOT TESTED | none set up |
| 24 | Admins use two-step sign-in; `ADMIN_MFA_REQUIRED=true` | NOT TESTED | after deployment |
| 25 | Accountant: invoice series, HSN, GST wording, credit notes | BLOCKED | accountant |
| 26 | Licences for theme image and city sounds | BLOCKED | owner |
| 27 | Developer and owner approval | BLOCKED | people |
