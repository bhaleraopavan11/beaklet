# Production release checklist

Current verdict: **NO-GO**

| # | Gate | Status |
|---|---|---|
| 1 | No open Critical or High findings | None found so far; testing incomplete |
| 2 | BUG-001 to BUG-003 fixed or accepted by the owner | [ ] open |
| 3 | `npm ci`, lint, 108 developer tests, build | [ ] BLOCKED |
| 4 | QA server tests (18) | [ ] NOT TESTED |
| 5 | Razorpay test mode: pay, fail, close, duplicate, refund, webhooks | [ ] BLOCKED |
| 6 | Emails delivered to Gmail and Outlook; SPF, DKIM, DMARC | [ ] BLOCKED |
| 7 | Database secured (least privilege, allow-list, TLS) | [ ] BLOCKED |
| 8 | Backup of database and uploads, and a successful restore | [ ] BLOCKED |
| 9 | Browser and phone checks | [ ] BLOCKED |
| 10 | Accessibility and performance on staging | [ ] BLOCKED |
| 11 | Trial import reconciled with WooCommerce | [ ] BLOCKED |
| 12 | Docker image built and run; `NODE_ENV`, `PUBLIC_URL`, `TRUST_PROXY`, uploads disk; one instance | [ ] BLOCKED |
| 13 | Monitoring, alerts and a rollback rehearsal ([GO-LIVE.md](../../docs/GO-LIVE.md)) | [ ] NOT TESTED |
| 14 | Accountant: invoice series, HSN, GST wording, credit notes | [ ] open |
| 15 | Developer and business-owner approval | [ ] open |

WordPress stays untouched until gates 1-15 are done.
