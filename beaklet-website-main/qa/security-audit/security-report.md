# Security, authentication and admin report

**Method:** code inspection plus offline tests. The separate automated security reviewer returned no result (its answer was blocked by a content filter), so there has been **one** review pass only. No running server was attacked. Get an independent penetration test on staging before launch.

## Findings
| # | Severity | File | Lines | Issue | Confidence |
|---|---|---|---|---|---|
| 1 | MEDIUM | server/src/lib/orderInput.js, emails/templates.js | 14, 19 | Links chosen by anyone reach shop emails (BUG-001) | 10/10 (executed) |
| 2 | MEDIUM | server/src/lib/orderViews.js | 60-66 | Unhandled rejection can stop the server (BUG-003) | 8/10 |
| 3 | LOW | server/src/lib/productInput.js | 43 | Blank price saved as 0, admin only (BUG-006) | 10/10 (executed) |

No authentication bypass, access-control break, price manipulation or payment-verification bypass was found by inspection.

## Controls seen in code
| Control | Evidence |
|---|---|
| Admin guard applied once for all `/api/admin` routes | code; test API-ADMIN-01 written |
| Orders need token, owner or admin; same 404 for missing and foreign | code; API-IDOR-01 written |
| Session tokens random and stored hashed; reset links single-use, 1 hour, sessions revoked | code |
| scrypt with salt and dummy hash for unknown emails | AUTH-PW-01 |
| Same-origin check plus SameSite=Lax (CSRF) | code |
| Request values coerced to text before queries (NoSQL injection) | code; API-INJ-01 written |
| No raw HTML in React; emails and SEO tags escaped | MAIL-01, SEO-01 |
| Login redirect stays on site | SEC-REDIR-01 |
| CSP, HSTS, nosniff, frame-ancestors (Helmet) | code; API-HDR-01 written |
| Uploads: type by file content, random names, size and count limits; return photos admin-only | code |
| Path traversal: `path.basename` on stored names | code |
| Private links blanked in logs; analytics off on private pages | LOG-01, PRIV-01 |
| CSV formula injection neutralised | CSV-01 |
| No committed secrets | SEC-SECRET-01 |
| CORS only in development | code |

## Who can do what
| Action | Visitor | Customer | Admin |
|---|---|---|---|
| Browse, quote, order, forms | yes | yes | yes |
| View an order | with its token | own | any |
| Addresses, password, order history | no | own | own |
| Anything under `/api/admin` | 401 | 403 | yes |

## OWASP API Top 10 (inspection)
Object-level, function-level and property-level authorisation: no issue found. Authentication: no issue found (no admin 2FA). Resource consumption: rate limits present, in memory, one instance only. Sensitive business flows: unconfirmed COD can tie up stock (documented). SSRF: no user-supplied URL is fetched. Misconfiguration: `TRUST_PROXY` must be set correctly. Inventory: documented. Unsafe consumption of APIs: Razorpay answers are checked for order, amount, currency and status.

## Administrator notes
Refunds record who did them; price, coupon and settings changes are not logged. No two-factor sign-in. Admin sessions last up to 30 days with "Remember me".

## Not tested
Live brute force and rate-limit bypass behind the real proxy, request smuggling, denial of service, TLS, host hardening, OWASP ZAP scan.
