# MongoDB, data integrity, backup and recovery

## Integrity (inspection)
| Item | Result |
|---|---|
| Unique: product slug and SKU, coupon code, coupon claim, order number, invoice sequence, user email, session and link tokens | present |
| Stock changed by one conditional update with a "hold" note | present; INV-RACE-01 written |
| Coupon once per customer and shared DOUL group | unique claim key; COUPON-RACE-01 written |
| Crash repair job (every 5 minutes) | present |
| Money stored as whole paise | yes (MIG-01, PAR-02) |
| Sessions and links expire by TTL index | present |
| Password hashes never returned | `toPublic` / projections |
| Missing: index or unique rule on `Order.wpId` | recommendation |
| Health check ignores the database | BUG-002 |

## Not tested
Connection loss and reconnect (Mongoose reconnects by default), pool limits, slow queries, restart during payment.

## Atlas (BLOCKED: no access)
Verify: least-privilege database user, TLS, IP allow-list, no public access, alerts, continuous or daily backups and retention.

The Compose file runs MongoDB without authentication on an internal network and has **no backup job**.

## Backup and recovery: BLOCKED / UNVERIFIED
No backup exists to check. Before launch:
1. Turn on automatic database backups **and** back up the uploads disk.
2. Restore both into an isolated copy.
3. Compare order, customer and invoice counts, and open a return photo.
4. Record the time taken and the data lost since the last backup.
