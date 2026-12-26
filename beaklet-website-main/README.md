# Beaklet website (MERN)

The whole Beaklet shop, rebuilt on **MongoDB, Express, React and Node** from the WordPress + WooCommerce site at beaklet.com.

**Developer picking this up? Start with [docs/PRODUCTION_HANDOVER.md](docs/PRODUCTION_HANDOVER.md).**

## Status at a glance

| | |
|---|---|
| Version | 0.2.0, full shop copy plus a safety and reliability pass, 26 Dec 2026 |
| Verdict | **Not ready to go live yet.** Not tried with a real database, payments, email or host, and the developer's own tests have not been run since the latest changes ([checklist](docs/RELEASE_CHECKLIST.md)) |
| Live? | **No.** beaklet.com still runs on WordPress. Nothing there was changed. |
| Where the code is | This folder. The first version is in the private repository https://github.com/Official-Clotite/beaklet-website; the latest changes are on a branch on one computer only |
| Backed up? | The first version yes, on GitHub. The latest changes not yet |
| What works | Every page of the old site, cart, wishlist, search, gift box, coupons, checkout (cash on delivery and Razorpay), customer accounts, order emails, GST invoices, reviews, returns with photos, abandoned-cart emails, an admin screen with two-step sign-in and an activity log, and an importer for WooCommerce data |
| Not tried with the real thing | Razorpay (needs test keys), sending email (needs a mail service), importing from the real WooCommerce (needs a read-only key), Docker |
| Not built | Shiprocket, WhatsApp messages, Google Merchant feed: see the handover |
| Next step | Developer: run all the checks, then connect Razorpay test keys and email on a trial address ([order of work](docs/PRODUCTION_HANDOVER.md)) |

## Run it on your computer

You need [Node.js 20.19 or newer](https://nodejs.org). Nothing else: without a database address the dev server starts a temporary one and fills it with the catalogue.

```
npm install
npm run dev
```

Open http://localhost:5173. The admin screen is at http://localhost:5173/admin. The two test logins (an admin and a customer) are in `server/src/data/devAccounts.js`; they exist only in the temporary database.

| Command | What it does |
|---|---|
| `npm run dev` | API on port 4000 and React on port 5173, both reload on save. Data is wiped at each restart unless `MONGODB_URI` is set |
| `npm test` | Server checks, each file on its own throw-away database |
| `npm run test:offline` | Offline and in-process QA checks (no MongoDB binary download) |
| `npm run test:qa` | Full QA suite, including MongoDB-backed API integration tests (Node 22 or newer) |
| `npm run lint` | Finds mistakes in the code |
| `npm run build` | Builds the React app into `client/dist`. Stop `npm run dev` first |
| `npm start` | Runs the server for real; needs `MONGODB_URI`. With `NODE_ENV=production` it also serves the built site |
| `npm run seed` | Adds missing products and coupons to the database named in `.env` |

Settings are explained one by one in `.env.example`.

## How it is put together

```
client/                 React app (Vite, React Router)
  public/media/         films, 3D pen models, images, sounds, fonts (served at /media/…)
  src/pages/            one file per page (same addresses as the old site)
  src/components/       page sections, header, footer, cart drawer…
  src/context/          ShopContext: catalogue, cart, wishlist, overlays
  src/admin/            the admin screen (/admin), separate from the shop's look
  src/styles/legacy/    the Beaklet stylesheet carried over unchanged from the old site
server/                 Express API; in production it also serves the React app
  src/routes/           the shop's API; routes/admin/ is for admins only
  src/lib/              the rules: pricing, orders, coupons, stock, refunds, invoices, sign-in, security
  src/models/           what is stored (Mongoose)
  src/emails/           every email the shop sends
  src/seo/              titles, product data, sitemap and robots for search engines
  src/import/           brings products, customers and orders over from WooCommerce
  src/data/             the catalogue, coupons and test logins
  test/                 the checks run by `npm test`
tools/compare-with-live/  screenshots both sites and reports differences
docs/                   see below
```

| Guide | For |
|---|---|
| [PRODUCTION_HANDOVER](docs/PRODUCTION_HANDOVER.md) | where things stand, what to do first, access needed |
| [API](docs/API.md) | every address of the server, the data, and the shop's rules |
| [PAYMENTS](docs/PAYMENTS.md) | Razorpay, refunds, what happens when something goes wrong |
| [DEPLOYMENT](docs/DEPLOYMENT.md) · [GO-LIVE](docs/GO-LIVE.md) · [ENVIRONMENT_VARIABLES](docs/ENVIRONMENT_VARIABLES.md) | hosting it, switching beaklet.com over, every setting |
| [BACKUP_AND_RECOVERY](docs/BACKUP_AND_RECOVERY.md) · [ROLLBACK](docs/ROLLBACK.md) · [INCIDENT_RESPONSE](docs/INCIDENT_RESPONSE.md) | when something goes wrong |
| [RELEASE_CHECKLIST](docs/RELEASE_CHECKLIST.md) · [QA_TEST_REPORT](docs/QA_TEST_REPORT.md) · [LOCAL_VERIFICATION](docs/LOCAL_VERIFICATION_2026-12-26.md) · [SECURITY_AUDIT](docs/SECURITY_AUDIT.md) · [KNOWN_ISSUES](docs/KNOWN_ISSUES.md) | whether it is safe to release |
| [IMPORT](docs/IMPORT.md) | moving data out of WooCommerce |
| [TESTING](docs/TESTING.md) | automatic checks and the by-hand list |
| [PORTING](docs/PORTING.md) | rules for changing pages without breaking the old look |
| [REVIEW](docs/REVIEW.md) | what the code reviews found and what was done |

Things worth knowing:

- **Prices are in paise and include 18% GST.** The browser never sends a price: `server/src/lib/pricing.js` is the only place an order is priced.
- **Class names like `bkh-…`, `elementor-…`** come from the old site, so that its stylesheet keeps working. Do not rename them without changing `styles/legacy/`.
- **The cart lives in the browser** and holds only what was chosen (pen, nib, quantity, gift options).

## Log

- 18 Dec 2026: first port from WordPress. All public pages, cart, checkout (no payment), forms, API with tests. Checked on laptop and phone size in the browser: every page opens, add to cart, gift box (2 to 6 pens), checkout to "Order placed", films play. 9 of 9 server tests pass, production build passes. (Claude)
- 24 Dec 2026: the full shop. Added accounts, coupons, GST, Razorpay, emails, invoices, reviews, returns with photos, abandoned carts, admin screen, search-engine pages, WooCommerce importer, hosting files. Pages compared with beaklet.com on laptop and phone size. Three code reviews (money, security, shop pages) and their fixes: see docs/REVIEW.md. (Claude)
- 24 to 26 Dec 2026: safety and reliability pass, on branch `engineering/production-readiness` (not pushed). Fixed the problems found by QA, added two-step sign-in for admins, an activity log, a safer clean-up of unpaid orders, health and settings checks, backup scripts and release documents. Offline checks, lint and build pass; the server tests, Docker and the real payment and email services have not been run: see docs/QA_TEST_REPORT.md. (Copilot)
