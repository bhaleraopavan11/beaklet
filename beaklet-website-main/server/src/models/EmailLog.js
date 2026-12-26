import mongoose from 'mongoose';

// A record of every email, so the shop can see what was sent (or would have been, without SMTP).
const emailLogSchema = new mongoose.Schema(
  {
    name: String, // which template, e.g. "order_received"
    to: String,
    subject: String,
    text: String,
    status: { type: String, enum: ['sent', 'logged', 'failed'], required: true },
    error: String,
  },
  { timestamps: true }
);
// These contain customer details: do not keep them for ever.
emailLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export const EmailLog = mongoose.model('EmailLog', emailLogSchema);
