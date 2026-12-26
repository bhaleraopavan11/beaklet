import mongoose from 'mongoose';

// Running numbers (order numbers, invoice numbers). $inc is atomic, so two orders never get the same one.
const counterSchema = new mongoose.Schema({ _id: String, seq: { type: Number, default: 0 } });
export const Counter = mongoose.model('Counter', counterSchema);

export async function nextNumber(name) {
  const doc = await Counter.findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { returnDocument: 'after', upsert: true });
  return doc.seq;
}
