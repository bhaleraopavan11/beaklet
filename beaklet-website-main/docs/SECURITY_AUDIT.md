# Security audit

**Date:** 26 Dec 2026. **Method:** reading the code, offline and in-process tests, and a review of the changes by a
separate AI code reviewer (its findings are S2, S7 and S11). **Not done:** attacks on a running server, a real
database, a scanner such as OWASP ZAP, or an independent penetration test. This is internal review, not certification.

An earlier automated security review of the code as received returned nothing (its answer was blocked by a content
filter), so the original code has had one inspection pass in this work, besides the developer's own reviews in
[REVIEW.md](REVIEW.md).

## Findings and what was done

| # | Severity | Finding | Status |
|---|---|---|---|
| S1 | Critical | Rolling back to the original code would accept any password for re-hashed accounts (introduced by this work, never released) | Fixed; tested against the original code |
| S2 | Critical | One long name in account details could freeze the server for about 50 seconds (introduced by this work, never released) | Fixed and tested |
| S3 | Medium | Anyone could put clickable links into shop emails | Fixed (BUG-001) |
| S4 | Medium | A background error could stop the server | Fixed (BUG-003) |
| S5 | Medium | Admins had no second sign-in step | Added: authenticator codes and recovery codes; enforce with `ADMIN_MFA_REQUIRED=true` |
| S6 | Medium | Admin sessions lasted up to 30 days | 12 hours |
| S7 | Medium | Admin sessions made before the upgrade would have kept that length | Refused |
| S8 | Medium | A paid order could be cancelled if the webhook was lost | Razorpay is asked first |
| S9 | Low | Health check blind to the database | Fixed (BUG-002) |
| S10 | Low | Blank price saved as 0; `true` accepted as a refund of 1 paisa | Fixed |
| S11 | Low | Password hashing below current advice, and timing that hinted which accounts are old | scrypt N=2^15, r=8, p=3; upgraded at sign-in; even timing |
| S12 | Low | Login redirect check could be tricked with tabs or new lines (the router blocked it) | Tightened |
| S13 | Low | No notice to the old address after an email or password change | Added |
| S14 | Low | No record of admin actions | Activity log |
| S15 | Low | Test-only packages have advisories (BUG-013) | Open |

## Controls in place

| Area | Controls |
|---|---|
| Access | one admin guard for all `/api/admin` routes; orders need a private token, the owner or an admin |
| Sign-in | scrypt, per-address and per-email limits, random hashed sessions, single-use reset links, TOTP for admins |
| Requests | same-origin check and SameSite cookies (CSRF); values turned into text before queries |
| Browser | Content-Security-Policy, HSTS, Permissions-Policy, no caching of account and admin answers |
| Payments | server-side prices; signature, amount and capture checked; webhook signature over raw bytes; refunds reserved first |
| Uploads | type checked by content, random names, size and count limits, return photos admin-only |
| Data | private links and secrets hidden in logs; CSV formulas neutralised; no secrets in the repository |

## Remaining risks

- Rate limits and lockouts are per server process and reset on restart.
- Cash on delivery and coupons can be abused with new emails and phone numbers.
- The Compose MongoDB has no password (no published port).
- MFA setup shows a key, not a QR code; recovery codes must be stored safely by each admin.
- See [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

## Before launch

Penetration test on staging by someone independent; check the proxy settings (`TRUST_PROXY`, TLS); least-privilege
database user; secrets only in host settings; an incident contact ([INCIDENT_RESPONSE.md](INCIDENT_RESPONSE.md)).
