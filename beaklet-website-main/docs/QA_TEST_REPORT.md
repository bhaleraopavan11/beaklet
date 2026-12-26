# QA test report

**Date:** 24 to 26 Dec 2026. **Code:** branch `engineering/production-readiness`, compared with `main` (the code as received).
**Tester:** the AI assistant that also made the changes. This is internal testing, not independent certification.

## Where the tests ran

Windows, Node 24.21.0, inside a sandbox that blocks workspace links and local network connections. So nothing
that needs a running server or database could run. The checks ran on a copy of the sources with the lockfile's
package versions installed flat (`qa/automation/verify/sync-scratch.ps1`).

## Results

| Check | Result |
|---|---|
| Lint | PASS |
| Lockfile matches the manifests (`npm ci --dry-run`; it fails on a deliberate mismatch) | PASS |
| Production build | PASS |
| Offline checks (`qa/automation/pure`) | PASS, 57 of 57 |
| In-process checks: the real app and routes with a stand-in database (`qa/automation/routes`) | PASS, 28 of 28 |
| Screen checks: two-step sign-in, order page, unpaid warning (UI-01 to 05) | PASS |
| Login redirect check | PASS |
| Hindi/Marathi invoice rendered to a picture and checked by eye | PASS |
| Original password code against new password hashes (rollback safety) | PASS, rejected |
| Developer server tests (108) | NOT TESTED |
| QA server tests (18, `qa/automation/api`) | NOT TESTED |
| Browser journeys (`e2e`) | NOT TESTED |
| Load test | NOT TESTED (script only checked against a stand-in) |
| Docker build, CI workflow | BLOCKED |
| Razorpay, email, Atlas, WooCommerce | BLOCKED |
| Real browsers and phones | BLOCKED |

"Stand-in database" means Mongoose calls are replaced in the test. Query behaviour against a real MongoDB,
indexes and concurrency are **not** proven by these checks.

## Defects from the first QA round

Details: [defect register](../qa/bug-reports/defect-register.md).

| Bug | Severity | Problem | Fix | Retest |
|---|---|---|---|---|
| 001 | Medium | Links in names and notes reached customer emails | refused or removed, bare domains too | PASS |
| 002 | Medium | Health said OK with the database down | pings the database, 503 | PASS (stand-in) |
| 003 | Medium | A background email error could stop the server | errors caught and logged | PASS |
| 004 | Low | 100%-off online order showed an error | reported as placed | PASS |
| 005 | Low | Phone without digits accepted | 10 digits needed | PASS |
| 006 | Low | Blank price saved as ₹0 | numbers only | PASS |
| 007 | Low | "Order received" for cancelled or failed orders | message per status | PASS |
| 008 | Low | Unpaid online order processed without warning | paid state and confirmation | PASS |
| 009 | Low | Refused status change saved tracking | checked first | PASS |
| 010 | Low | Hindi/Marathi unreadable on invoices | embedded font | PASS |
| 011 | Low | Imported orders all labelled Razorpay | real gateway name | PASS |
| 012 | Low | Docs promised CI that did not exist | workflow added | NOT TESTED on GitHub |
| 013 | Low | Advisories in test-only packages | none yet | OPEN |

## Problems found while doing this work, and fixed

| Problem | How it was found |
|---|---|
| The new link check could freeze the server for about 50 seconds with one long name | code review |
| Going back to the original code would have **accepted any password** for accounts whose password was re-hashed | writing the rollback guide |
| The new unique index on imported order ids could have stopped all invoice numbering if it failed to build | writing the deployment guide |
| Admin sessions made before the upgrade would have lasted up to 30 days | code review |
| Sign-in timing showed which accounts still had old hashes | reading the password code again, and code review |
| The expiry job could have cancelled an order with money if recording the payment failed | self-review |
| The activity log listed unchanged lists as changes | self-review |

## Performance

- Customer list: one order query per page instead of one per customer. Product reviews: count and average come
  from the database and 100 reviews are loaded.
- Bundle (gzip): shop 130 kB as before, admin 23 kB (was 21), 3D viewer 300 kB loaded only where used.
- Response times, page speed and load: not measured.

## Next

On a normal computer: `npm ci`, then `npm run lint`, `npm test`, `npm run test:qa`, `npm run build`, and `e2e`.
Then the gates in [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md).
