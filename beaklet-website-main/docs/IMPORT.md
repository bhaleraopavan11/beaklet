# Moving customers, orders and reviews from WooCommerce

One command reads the old shop and writes into the new database. It only **reads** WordPress, sends
**no emails**, prints **only counts**, and can be run again and again.

## Before you start

1. The new database is filled: `npm run seed` (products and coupons). Orders are matched to products by
   their WordPress id, then SKU, then name.
2. `MONGODB_URI` in `.env` points at it.
3. Back up the database.

## Option A: read the live shop (easiest)

In WordPress: WooCommerce → Settings → Advanced → REST API → **Add key**, permission **Read**. Put the
three values in `.env`:

```
WOO_URL=https://beaklet.com
WOO_KEY=ck_…
WOO_SECRET=cs_…
```

```
node server/src/import/woocommerce.js --dry-run     # look first
node server/src/import/woocommerce.js --write       # then do it
```

Delete the key in WordPress when you are finished.

## Option B: from files

Save the answers of the WooCommerce REST API (same shape, one list per file) as `customers.json`,
`orders.json` and `reviews.json` in one folder **outside this project**: they hold personal data.
A missing file is skipped. WordPress's CSV exports do not have the right shape.

```
node server/src/import/woocommerce.js --dry-run --from C:/somewhere/woo-export
```

Delete the folder afterwards.

## What happens to the data

| Old shop | New shop |
|---|---|
| Customers | Accounts **without a password**. Passwords cannot be moved: each person uses "Lost your password?" when they next want to sign in. Matched by email address. |
| Orders | Same order number, date, amounts (in paise), GST split, addresses, refunds. Matched by WooCommerce id. |
| Order status | `on-hold` → `on_hold`, `pre-ordered` → `pre_ordered`, the rest keep their name. Binned and unfinished-checkout orders are left out. |
| Guest orders | Appear in an account once that person has proven the email address (the password link). |
| Coupons used | Counted, so "once per customer" still holds. Codes that do not exist in the new shop are skipped. |
| Reviews | Approved stay approved, held ones wait for approval, spam is left out. |
| Stock | Not touched. Type the current stock numbers in the admin screen. |

## Running it again

Nothing is duplicated. An order changed **in the new shop** after its last change in WooCommerce is left
alone; so are accounts that already have a password here, and reviews already imported (also their text).

## Read the counts

`skipped: …` lines say why something was left out (no email address, no products, unknown status).
Compare the number of orders with WooCommerce's order list before going live.

## Ask the accountant

Old orders are **not** given numbers from the new invoice series. If the old shop's invoice plugin stored a
number it is kept; otherwise the invoice is numbered `WC-<order number>`. Keep the invoices WordPress
already produced: they remain the legal originals.
