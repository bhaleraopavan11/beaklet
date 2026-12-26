# WooCommerce migration

The live WordPress site was not contacted or changed. No real data was used.

| Check | Status | Evidence |
|---|---|---|
| Money read from text without float errors | PASS | MIG-01 |
| India state codes map to checkout states | PASS | MIG-02 |
| GMT dates, review HTML, empty addresses | PASS | MIG-03..05 |
| All data read before anything is written; dry run changes nothing | PASS (inspection) | `import/woocommerce.js` |
| Re-run matches orders by `wpId`, keeps newer changes made in the new shop | PASS (inspection) | `import/orders.js` |
| No emails sent, no passwords copied, admins not imported as admin | PASS (inspection) | `import/customers.js` |
| Coupon use counted once per customer | PASS (inspection) | `import/coupons.js` |
| Payment method fidelity | FAIL (inspection) | BUG-011 |
| Stock | NOT APPLICABLE | not imported: enter by hand |
| Refund dates | note | taken from the order's last change date |
| Interrupted import, real volume, reconciliation | NOT TESTED | |
| Real import | BLOCKED | read-only key or sanitised export |

## Before the real import
Back up both sides, run `--dry-run`, compare counts and totals by status (orders, refunds, customers, coupon uses, reviews) with WooCommerce, then `--write` only with written approval.
