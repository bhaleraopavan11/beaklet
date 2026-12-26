# Backup and recovery

**Status: never tested.** No backup has been made or restored yet. Do one full restore drill before go-live, and
again every few months.

## What to back up

| What | Where | Note |
|---|---|---|
| Database (`beaklet`) | MongoDB | orders, customers, products, coupons, reviews, messages, activity log |
| Uploaded files | `UPLOAD_DIR` | product photos and customers' return photos |
| Settings and secrets | host settings / `.env` | keep a copy in a password manager, **including `MFA_SECRET_KEY`** |
| Code | Git | tag each release |

Backups hold customers' personal data: encrypt them, limit who can read them, and keep them off the web server.

## Targets (proposed; the owner decides)

- Lose at most **24 hours** of data (use point-in-time backups to get close to zero for orders).
- Be back within **4 hours**.
- Keep daily copies for 30 days and a monthly copy for a year. Check what tax law needs for invoices with the accountant.

## Taking backups

**MongoDB Atlas:** turn on cloud backups (the free tier has none) and back up `UPLOAD_DIR` separately.

**Docker Compose:** `sh scripts/backup.sh /srv/backups` writes the database and the uploads. Run it daily and
copy the files to another machine, for example with cron:

```
0 2 * * * cd /srv/beaklet && sh scripts/backup.sh /srv/backups && find /srv/backups -type f -mtime +30 -delete
```

**Without Docker:**

```
mongodump --config=mongo.yml --gzip --archive=db.archive.gz     # mongo.yml holds "uri:", readable only by you
tar -czf uploads.tar.gz -C "$UPLOAD_DIR" .
```

## Restoring

Docker: `sh scripts/restore.sh backups/db-….archive.gz backups/uploads-….tar.gz` (it asks you to type `RESTORE`,
stops the app, **replaces** the database and starts the app again). The script has not been run yet.

Without Docker: stop the app, then `mongorestore --config=mongo.yml --gzip --archive=db.archive.gz --drop
--nsInclude='beaklet.*'`, unpack the uploads into `UPLOAD_DIR` and start the app.

For a drill, restore into a copy instead: `--nsFrom='beaklet.*' --nsTo='beaklet_drill.*'`.

## After restoring

1. **Invoice numbers.** The next number is the highest one in the database plus one, so numbers issued after the
   backup would be given out again. Before taking orders, find the last invoice sent (shop mailbox, Razorpay)
   and agree with the accountant how to handle the gap.
2. **Payments.** Compare Razorpay's payments since the backup time with the orders; handle any missing ones by hand.
3. Count orders, customers and products; open an invoice and a return photo; sign in as admin.
4. Sign-ins, password changes and two-step settings go back to how they were at the backup. After a break-in,
   also empty the `sessions` and `loginlinks` collections and have admins change their passwords.
5. Write down when the backup was from, what was lost and how long recovery took.
