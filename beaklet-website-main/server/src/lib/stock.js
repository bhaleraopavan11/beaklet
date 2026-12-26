// Stock is only ever changed with a single conditional update, so two buyers can never take the same last pen.
// The same update leaves a note on the product (a "hold": who took how many). If the server dies before the
// order is saved, the sweep in repair.js finds the note and puts the pens back.
import mongoose from 'mongoose';
import { Product } from '../models/Product.js';
import { HttpError } from './http.js';

/**
 * Take stock for the order lines (products without stock tracking are skipped).
 * Returns { held, low }: what was taken, and the products that just dropped to their low-stock level.
 * All or nothing: if one product is short, what was already taken goes back and this throws 409.
 */
export async function takeStock(lines, orderId) {
  const wanted = new Map();
  for (const l of lines) {
    if (l.product) wanted.set(String(l.product), (wanted.get(String(l.product)) || 0) + l.quantity);
  }
  const tracked = await Product.find({ _id: { $in: [...wanted.keys()] }, trackStock: true }, { name: 1 }).lean();

  const held = [];
  const low = [];
  for (const p of tracked) {
    const quantity = wanted.get(String(p._id));
    const hold = new mongoose.Types.ObjectId();
    const after = await Product.findOneAndUpdate(
      { _id: p._id, stock: { $gte: quantity } },
      { $inc: { stock: -quantity }, $push: { holds: { _id: hold, order: orderId, quantity, at: new Date() } } },
      { returnDocument: 'after' }
    ).lean();
    if (!after) {
      await returnStock(held);
      throw new HttpError(409, `Sorry, we do not have enough ${p.name} in stock.`);
    }
    held.push({ product: p._id, quantity, hold });
    // Only on the order that crosses the line, so the shop gets one email and not one per order.
    if (after.stock <= after.lowStockAt && after.stock + quantity > after.lowStockAt) low.push(after);
  }
  return { held, low };
}

/** Put stock back. A hold can only be given back once, however many times this is called. */
export async function returnStock(held = []) {
  for (const h of held) {
    const filter = h.hold ? { _id: h.product, 'holds._id': h.hold } : { _id: h.product };
    await Product.updateOne(filter, { $inc: { stock: h.quantity }, ...(h.hold && { $pull: { holds: { _id: h.hold } } }) });
  }
}

/** The pens have left the building: drop the notes without putting anything back. */
export async function forgetStock(held = []) {
  for (const h of held) {
    if (h.hold) await Product.updateOne({ _id: h.product }, { $pull: { holds: { _id: h.hold } } });
  }
}
