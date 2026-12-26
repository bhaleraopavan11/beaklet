// Product reviews. Once imported, approving or rejecting happens here, so a second run never overwrites one.
import { Review } from '../models/Review.js';
import { clean, cleanEmail, plainText, toDate } from './convert.js';

const STATUS = { approved: 'approved', hold: 'pending' }; // spam and binned reviews are left behind

export async function importReviews(rows, { write, count, findProduct }) {
  for (const row of rows) {
    const status = STATUS[row.status || 'approved'];
    const slug = /\/product\/([^/?]+)/.exec(row.product_permalink || '')?.[1];
    const product = findProduct({ id: row.product_id, slug, name: row.product_name });
    const review = {
      wpId: Number(row.id),
      product: product?._id,
      name: clean(row.reviewer, 80) || 'Customer',
      email: cleanEmail(row.reviewer_email),
      rating: Number(row.rating),
      text: plainText(row.review).slice(0, 2000),
      status,
      createdAt: toDate(row.date_created_gmt) || new Date(),
    };
    if (!status) {
      count('reviews', 'skipped: spam or binned');
      continue;
    }
    const invalid = await new Review(review).validate().catch((err) => err);
    if (invalid) {
      count('reviews', `skipped: missing or invalid ${Object.keys(invalid.errors).join(', ')}`);
      continue;
    }
    if (await Review.exists({ wpId: review.wpId })) {
      count('reviews', 'already here');
      continue;
    }
    count('reviews', 'new');
    if (write) {
      await Review.updateOne({ wpId: review.wpId }, { $setOnInsert: review }, { upsert: true, timestamps: false });
    }
  }
}
