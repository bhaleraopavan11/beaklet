// Old customers become accounts WITHOUT a password. WordPress stores passwords in its own scrambled
// form that cannot be moved. They choose a new one with "Lost your password?"; nothing is emailed here.
import { User } from '../models/User.js';
import { clean, cleanEmail, toAddress, toDate } from './convert.js';

export function toUser(c) {
  const email = cleanEmail(c.email);
  if (!email) return null;
  return {
    email,
    firstName: clean(c.first_name || c.billing?.first_name, 80),
    lastName: clean(c.last_name || c.billing?.last_name, 80),
    shipping: toAddress(c.shipping, c.billing?.phone) || undefined,
    billing: toAddress(c.billing) || undefined,
    createdAt: toDate(c.date_created_gmt),
  };
}

/** Returns a Map from the WordPress customer id to our user id, for linking their orders. */
export async function importCustomers(rows, { write, count }) {
  const ids = new Map();
  const seen = new Set();
  for (const row of rows) {
    const user = toUser(row);
    if (!user || seen.has(user.email)) {
      count('customers', user ? 'skipped: same email twice' : 'skipped: no email address');
      continue;
    }
    seen.add(user.email);
    const existing = await User.findOne({ email: user.email }, { _id: 1, passwordHash: 1, role: 1 }).lean();

    // Someone who has already set a password here (or an admin) is in charge of their own details.
    if (existing && (existing.passwordHash || existing.role === 'admin')) {
      count('customers', 'kept (already has an account here)');
      ids.set(row.id, existing._id);
      continue;
    }
    count('customers', existing ? 'updated' : 'new');
    if (!write) {
      ids.set(row.id, existing?._id || null);
      continue;
    }
    const { createdAt, ...details } = user;
    const saved = await User.findOneAndUpdate(
      { email: user.email },
      { $set: details, $setOnInsert: { role: 'customer', emailVerified: false, createdAt: createdAt || new Date() } },
      { upsert: true, returnDocument: 'after', timestamps: false, projection: { _id: 1 } }
    ).lean();
    ids.set(row.id, saved._id);
  }
  return ids;
}
