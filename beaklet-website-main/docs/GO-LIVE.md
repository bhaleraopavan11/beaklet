# Going live checklist

WordPress keeps running untouched until the last step, so there is always a way back.

## A. On a trial address first (for example new.beaklet.com)

Protect it with a password at the host, so search engines do not index a second copy of the shop.

- [ ] Hosted as in [DEPLOYMENT.md](DEPLOYMENT.md), `PUBLIC_URL` set to the trial address
- [ ] `npm run seed`, admin account made, prices, stock and coupons checked in the admin screen
- [ ] `MFA_SECRET_KEY` set, every admin uses two-step sign-in, then `ADMIN_MFA_REQUIRED=true`
- [ ] A backup restored once as a drill ([BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md))
- [ ] A trial import ([IMPORT.md](IMPORT.md)) and the counts compared with WooCommerce
- [ ] The checklist in [TESTING.md](TESTING.md)

## B. Payments

- [ ] Razorpay **test** keys first: UPI, card, a failed payment, a closed window, a refund from admin
- [ ] Webhook added in Razorpay: `https://<address>/api/webhooks/razorpay`, events `payment.authorized`, `payment.captured`,
      `payment.failed`, `refund.processed`, `refund.failed`, and its secret in `RAZORPAY_WEBHOOK_SECRET`
- [ ] Live keys (with a **new** webhook for the live mode), then one small real order, refunded

## C. Email

- [ ] SMTP service chosen, `SMTP_URL` and `MAIL_FROM` set
- [ ] SPF and DKIM records from that service added to the domain's DNS (and DMARC if missing). Keep the
      existing SPF entries for the company mailbox: a domain may have only **one** SPF record
- [ ] Test order emails to Gmail and Outlook do not land in spam

## D. Things WordPress did that need a decision

These are **not** built into this code. Decide each before switching.

- [ ] **Shiprocket**: connect it (new work) or create shipments by hand and type the tracking number in admin
- [ ] **WhatsApp** button or order messages from the WordPress plugin: rebuild, replace or drop
- [ ] **Google Merchant Center**: the WordPress product feed will stop. Make a new feed or switch listings off
- [ ] Any other plugin on the WordPress "Plugins" page: go through the list
- [ ] Statistics: `GA_ID`, `CLARITY_ID`, `META_PIXEL_ID`. The old site used `G-R5K3923H4F`, `zm9xbgf2mn`
      and `1398403008536414`. Check that they actually receive visits, and that the privacy policy still fits
- [ ] Current invoice numbering and GST wording approved by the accountant

## E. The switch (pick a quiet hour)

- [ ] A day before: lower the DNS time-to-live (TTL) of the website records to 5 minutes
- [ ] Take the "before" screenshots of the live site (`tools/compare-with-live`)
- [ ] Full backup of WordPress (files and database) and of the new database
- [ ] Put the old shop in maintenance mode so no order arrives in between
- [ ] **Final import**: `--dry-run`, then `--write`
- [ ] Set `PUBLIC_URL=https://beaklet.com` and restart
- [ ] Point the website records (A / AAAA / CNAME) to the new host. **Do not touch MX or other mail records**
- [ ] Check: home, a product, one real order, emails, `/api/health`, `/sitemap.xml`, an old link such as
      `/product-category/city-edition/`
- [ ] Google Search Console: submit `https://beaklet.com/sitemap.xml`; watch "Pages" for errors for two weeks

## F. Rollback to WordPress

- [ ] Do **not** delete or cancel the old hosting for at least 30 days
- [ ] To go back: point the website records at the old host again and end maintenance mode
- [ ] Orders taken by the new shop in the meantime are not in WooCommerce: export them from admin
      (Orders → CSV) and handle them by hand. Leave the new server running until Razorpay has nothing pending
- [ ] Set the old Razorpay webhook (the WooCommerce one) active again if it was switched off
