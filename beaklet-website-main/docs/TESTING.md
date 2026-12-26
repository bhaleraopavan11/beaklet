# Testing

## Automatic checks (also run by GitHub on every pull request)

```
npm ci
npm run lint     # mistakes in the code
npm test         # server checks, each file with its own throw-away database
npm run test:qa  # independent QA checks (needs Node 22 or newer)
npm run build    # the React app builds
```

One file only: `node --test server/test/seo.test.js`. The first run downloads a small MongoDB.
The CI workflow (`.github/workflows/ci.yml`) has not run yet.

The results of the last full run, and what could not be run, are in [QA_TEST_REPORT.md](QA_TEST_REPORT.md).

### Browser journeys

```
cd e2e
npm install
npx playwright install chromium
npm test          # starts "npm run dev" itself; desktop and phone size
```

### Load

`node qa/performance-testing/load.mjs http://localhost:4000 10 30` (users, seconds). It refuses beaklet.com;
a staging host must be named in `LOAD_TEST_HOST`.

## By hand, on your computer

`npm run dev`, then http://localhost:5173. Without `MONGODB_URI` the data is thrown away at each restart and
two ready-made logins exist (an admin and a customer): see `server/src/data/devAccounts.js`. Emails are
printed in the terminal instead of being sent. These logins are never created in production.

## Looks like the old site?

`tools/compare-with-live/` screenshots both sites and reports the differences (see its README).

## Before each release, on laptop and phone

- [ ] Home, shop and each product page: films play, 3D pen turns, nothing scrolls sideways
- [ ] Add to cart, change quantity, remove; wishlist; search
- [ ] Gift box with 2 and with 6 pens; gift wrap and note
- [ ] Coupon: works once, refused the second time for the same email
- [ ] Order with cash on delivery: emails arrive, invoice PDF opens, stock goes down
- [ ] Order with Razorpay **test** keys: pay, fail a payment, close the window without paying
- [ ] Register, lost password, sign in, order history
- [ ] Contact form, return request with a photo, newsletter
- [ ] Admin: change status and tracking, add a note, refund, add a product with a photo
- [ ] Admin: turn on two-step sign-in, sign in with a code and with a recovery code; Activity shows the changes
- [ ] `/robots.txt`, `/sitemap.xml`, and "view source" on a product page shows its own title

## Search tags

The page title and description are put in by the server (`server/src/seo`), so check them on a built copy
(`npm run build`, then `NODE_ENV=production npm start` with `MONGODB_URI` and `PUBLIC_URL=http://localhost:4000`
set), not on the dev server at port 5173.
After going live, test a product page with Google's "Rich Results Test".
