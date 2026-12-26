import { Order } from '../models/Order.js';

const key = (user, product) => `${user}:${product}`;

/**
 * Which reviews are by a buyer: the writer was signed in AND that account has a completed order for
 * that very product. A typed email address proves nothing, so it is never used.
 * Returns a function: (review) => true or false.
 */
export async function verifiedChecker(reviews) {
  const users = reviews.map((r) => r.user).filter(Boolean);
  if (!users.length) return () => false;
  const orders = await Order.find({ user: { $in: users }, status: 'completed' }, 'user lines.product').lean();
  const bought = new Set(orders.flatMap((o) => o.lines.map((l) => key(o.user, l.product))));
  // `product` may be an id or (in admin) the loaded product.
  return (r) => Boolean(r.user) && bought.has(key(r.user, r.product?._id || r.product));
}
