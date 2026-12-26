// Copy customers, orders, coupon use and reviews from the old WooCommerce shop. See docs/IMPORT.md.
//   node server/src/import/woocommerce.js --dry-run            read and count, change nothing
//   node server/src/import/woocommerce.js --write              do it
//   add  --from <folder>  to read exported JSON files instead of the live shop
// Safe to run again. Sends no emails. Prints counts only, never anyone's details.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import dotenv from 'dotenv';
import { connectDb, disconnectDb } from '../db.js';
import { importCouponUse } from './coupons.js';
import { importCustomers } from './customers.js';
import { importOrders } from './orders.js';
import { productFinder } from './products.js';
import { importReviews } from './reviews.js';
import { fileSource, restSource } from './source.js';

/** `source(kind)` returns the old rows. Returns the counts: { orders: { new: 3, ... }, ... } */
export async function runImport({ source, write = false }) {
  const counts = {};
  const count = (area, what) => {
    counts[area] ??= {};
    counts[area][what] = (counts[area][what] || 0) + 1;
  };

  // Everything is read before anything is written, so a broken download cannot leave half an import.
  const rows = {};
  for (const kind of ['customers', 'orders', 'reviews']) rows[kind] = await source(kind);

  const findProduct = await productFinder();
  const userIds = await importCustomers(rows.customers, { write, count });
  const orders = await importOrders(rows.orders, { write, count, findProduct, userIds });
  await importCouponUse(orders, { write, count });
  await importReviews(rows.reviews, { write, count, findProduct });
  return counts;
}

async function main(args) {
  const write = args.includes('--write');
  if (write === args.includes('--dry-run')) throw new Error('Say which: --dry-run (look only) or --write.');

  dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../.env') });
  const { MONGODB_URI, WOO_URL, WOO_KEY, WOO_SECRET } = process.env;
  if (!MONGODB_URI) throw new Error('Set MONGODB_URI in .env first: the import needs the real database.');

  const at = args.indexOf('--from');
  let source;
  if (at >= 0) {
    if (!args[at + 1]) throw new Error('--from needs a folder.');
    // npm and the README run from the project folder; a relative path means "from where I typed it".
    source = fileSource(path.resolve(args[at + 1]));
  } else {
    if (!WOO_URL || !WOO_KEY || !WOO_SECRET) throw new Error('Set WOO_URL, WOO_KEY and WOO_SECRET, or use --from <folder>.');
    source = restSource({ url: WOO_URL, key: WOO_KEY, secret: WOO_SECRET });
  }

  await connectDb();
  try {
    console.log(write ? 'Importing…' : 'Dry run: nothing will be changed.');
    console.log(JSON.stringify(await runImport({ source, write }), null, 2));
  } finally {
    await disconnectDb();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((err) => {
    // A database error message can quote the record it choked on, so only its code is shown.
    console.error(err.name?.startsWith('Mongo') ? `Database error (${err.code ?? err.name}).` : err.message);
    process.exitCode = 1;
  });
}
