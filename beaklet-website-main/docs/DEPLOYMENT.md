# Deployment

Putting the shop on a server. **This has not been done yet:** the app has never run on a real host, and the
Docker image has never been built. Do the first deployment on a trial address and treat it as a test.
To switch beaklet.com over afterwards, follow [GO-LIVE.md](GO-LIVE.md); to undo a release, [ROLLBACK.md](ROLLBACK.md).

## What the host must give you

| Need | Why |
|---|---|
| Node 20.19 or newer, or Docker | runs the server |
| MongoDB 7 (for example MongoDB Atlas) with daily backups | products, orders, customers |
| **A disk that survives new releases** (or object storage, which needs code changes in `server/src/lib/uploads.js`) | uploaded product photos and customers' return photos |
| **Exactly one running copy**, always on | the server itself cancels unpaid orders and sends cart reminders on a timer, and counts login attempts in memory |
| HTTPS | sign-in cookies only travel over HTTPS in production |

So: no serverless functions, no "sleep when idle" free plans, no auto-scaling to two copies.

## Settings

Copy `.env.example` to `.env` (or type the same names into the host's settings page). Every name is explained
in [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md). The minimum:

```
NODE_ENV=production
PUBLIC_URL=https://beaklet.com
TRUST_PROXY=1                   # see below
MONGODB_URI=mongodb+srv://…
UPLOAD_DIR=/data/uploads        # on the permanent disk
MFA_SECRET_KEY=…                # 32+ random characters, for two-step admin sign-in
SMTP_URL=…                      # otherwise no email is sent
MAIL_FROM=Beaklet <official@beaklet.com>
RAZORPAY_KEY_ID=…  RAZORPAY_KEY_SECRET=…  RAZORPAY_WEBHOOK_SECRET=…
```

`PUBLIC_URL` is what goes into emails, search-engine tags and the sitemap. It is never guessed from the request.

In production the server **refuses to start** (and says why) if `MONGODB_URI` or `PUBLIC_URL` is missing or
unsafe, `RAZORPAY_API_URL` is set, only one Razorpay key is set, or the keys have no webhook secret. It warns
about other gaps, such as no email or no upload folder: read the first lines of the log after every release.

## Without Docker

```
npm ci --include=dev                  # the build tools are needed even on the real host
npm run build
npm run seed                          # once: products and coupons that are missing
node server/src/createAdmin.js        # once: asks for the admin email and password
npm start                             # with NODE_ENV=production
```

Keep `npm start` running with the host's process manager so it restarts after a crash or reboot.

Then sign in at `/admin`, open **Security** and turn on two-step sign-in. When every admin has done so, set
`ADMIN_MFA_REQUIRED=true` and restart.

## With Docker

```
docker compose up -d --build
docker compose exec app node server/src/seed.js
docker compose exec app node server/src/createAdmin.js
```

The compose file brings its own MongoDB (kept in the `mongo-data` volume, not reachable from outside) and
keeps uploads in the `uploads` volume. That MongoDB has **no password**; it relies on having no open port, so for
a bigger setup use a managed database with a login instead. The app listens on `127.0.0.1:4000` only: put a web
server with HTTPS in front of it. Logs are kept to 5 files of 10 MB. `docker compose down -v` **deletes all
data**; never use `-v` on the real host.

## HTTPS in front

Any reverse proxy or host load balancer works. With Caddy, which gets the certificate itself:

```
new.beaklet.com {
    reverse_proxy 127.0.0.1:4000
}
```

With nginx (certificate already set up), inside the `server` block:

```
client_max_body_size 25m;            # return requests carry up to four 5 MB photos
location / {
    proxy_pass http://127.0.0.1:4000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

**Set `TRUST_PROXY` to the number of proxies in front of the app**: 1 for a single web server or load balancer (most
hosts), 2 for example with Cloudflare and nginx, 0 for none. Too low and all visitors share one rate limit, so real
customers get "too many requests". Too high and anyone can fake their address and dodge the login limits. To check:
the `ip` in the log lines must be the visitor's own.

Without `MONGODB_URI` the server refuses to start. Only `npm run dev` may use the temporary database, because that
one comes with a published test password.

## Database

- MongoDB Atlas (or a managed MongoDB 7): a database user with `readWrite` on this database only, TLS, and an IP
  allow-list with the host's address. Turn on backups and alerts.
- Indexes are created automatically at start. If one cannot be built (for example a unique index over data that
  already has duplicates), the log says `database index not built`: fix the data and restart. While an index on
  orders is missing, no new invoice numbers are given out.

## Health, logs and stopping

| Address | Meaning |
|---|---|
| `/api/health/live` | the process answers (use for "restart if dead") |
| `/api/health` or `/api/health/ready` | the database answers too; `503` if not, or while stopping (use for the uptime monitor) |

In production the log is one JSON object per line, with a `requestId` that matches the `X-Request-Id` header.
Passwords, tokens and private links are blanked. On `SIGTERM` the server finishes requests in progress
(up to 10 seconds) and closes the database, so give the host at least 15 seconds to stop it.

## A new release

1. Back up first ([BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md)) and note the version running now.
2. Pull, then `npm ci --include=dev && npm run build` and restart (Docker: `docker compose up -d --build`).
3. Check `/api/health`, the start-up warnings, and one order with Razorpay test keys on the trial copy.
4. Tick [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md). If something is wrong, [ROLLBACK.md](ROLLBACK.md).

`.github/workflows/ci.yml` checks every pull request (lint, tests, build, dependency audit, Docker start-up).
It has not run yet. If uploading it to GitHub is refused, the login used needs the `workflow` permission.
