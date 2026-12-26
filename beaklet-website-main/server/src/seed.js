import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import dotenv from 'dotenv';
import { coupons } from './data/coupons.js';
import { hiddenProducts } from './data/hiddenProducts.js';
import { products } from './data/products.js';
import { connectDb, disconnectDb } from './db.js';
import { Coupon } from './models/Coupon.js';
import { Product } from './models/Product.js';

/**
 * Add the catalogue and coupons that are missing. Anything already in the database is left alone,
 * so prices, stock and texts changed in the admin screen survive. `force` puts the originals back.
 */
export async function seedProducts({ quiet = false, force = false } = {}) {
  const sets = [
    [Product, 'slug', [...products, ...hiddenProducts]],
    [Coupon, 'code', coupons],
  ];
  let written = 0;
  for (const [Model, key, rows] of sets) {
    for (const row of rows) {
      const filter = { [key]: row[key] };
      if (force) {
        await Model.replaceOne(filter, row, { upsert: true });
        written += 1;
      } else if (!(await Model.exists(filter))) {
        await Model.create(row);
        written += 1;
      }
    }
  }
  if (!quiet) console.log(`[seed] ${written} products and coupons written.`);
}

// Run directly:  npm run seed            (add what is missing)
//                npm run seed -- --force (reset the catalogue and coupons to the originals)
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.env') });
  if (!process.env.MONGODB_URI) {
    console.error('Set MONGODB_URI in .env first. (Without it the dev server seeds its own temporary database.)');
    process.exit(1);
  }
  await connectDb();
  await seedProducts({ force: process.argv.includes('--force') });
  await disconnectDb();
}
