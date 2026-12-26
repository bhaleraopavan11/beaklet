# Test strategy

**Goal:** independently find what can go wrong before customers do. Testing only; no application code is changed.

## Levels
| Level | What | Where |
|---|---|---|
| Offline | real source modules with stubbed browser and Razorpay; static scans | [automation/pure](automation/pure) |
| Server | parallel requests, access matrix, webhooks, outages on a throw-away database and pretend Razorpay | [automation/api](automation/api) |
| Developer regression | the 108 existing tests | `npm test` |
| Staging (manual) | Razorpay test mode, email, browsers, devices, accessibility, load, restore drill | needs access |

## Risk order
Payments and totals, then sign-in and access, data integrity, admin, migration, then performance, browsers and SEO.

## Data and safety
No production systems, live keys or real customer data. Attacks are non-destructive and only against local or approved staging copies.

## Status words
PASS / FAIL (executed, with evidence), BLOCKED (access or environment missing), NOT TESTED (not executed), NOT APPLICABLE.

## Exit criteria
No open Critical or High; Medium fixed or accepted by the owner; server and developer tests green; Razorpay test mode, email, backup restore and device checks passed.

## This environment
The AI sandbox refused to create the npm workspace link (`EPERM` on `node_modules\beaklet-server`) and refused connections to local servers (`EACCES`), so nothing that needs installed packages or a running server could be executed. Docker is not installed.
