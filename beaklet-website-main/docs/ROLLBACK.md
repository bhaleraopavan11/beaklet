# Rollback

Two different things: undoing a **release** of the new shop, and going back to **WordPress**.
**Status: never rehearsed.** Try both on the trial address before go-live.

## Before every release

- Note the running commit (`git rev-parse --short HEAD`), and tag it: `git tag release-YYYY-MM-DD`.
- Back up the database and uploads ([BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md)).

## Roll back a release

1. `git checkout <previous tag>`
2. `npm ci --include=dev && npm run build`, then restart. Docker: `docker compose up -d --build`.
3. Check `/api/health`, the start-up log, a product page and a test order.

Do **not** restore the database for a code problem: that loses orders taken since the backup. Restore only if the
data itself is damaged.

### Going back to the version before this hardening work (git branch `main`)

The data stays readable, but:

- **Passwords:** the old code rejects hashes in the new format (tested). Anyone who set or changed a password, or
  signed in, after the upgrade must use "Lost your password?"; reset the admin with `createAdmin.js`.
- **Two-step sign-in** is ignored by the old code: admins sign in with the password only.
- The activity log stays in the database but is no longer written or shown.
- Admin sessions can again last 30 days.
- New database indexes are harmless to the old code.

## Back to WordPress (after go-live)

Follow section F of [GO-LIVE.md](GO-LIVE.md): point DNS back, export the new orders from admin (Orders → CSV) and
handle them by hand, keep the new server running until Razorpay has nothing pending, and re-enable the old
Razorpay webhook. Keep the WordPress hosting for at least 30 days.

## Who decides

Name one person who may order a rollback, and agree the trigger beforehand: for example, checkout failing for more
than 15 minutes, payments not being recorded, or customers seeing other people's data.
