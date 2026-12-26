import mongoose from 'mongoose';

// One record per email address: what was in the cart when they left the checkout.
const cartItemSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true },
    nib: String,
    quantity: { type: Number, required: true, min: 1 },
    giftWrap: Boolean,
    giftNote: String,
    inGiftBox: Boolean,
    boxId: String,
  },
  { _id: false }
);

const abandonedCartSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true },
    items: [cartItemSchema],
    couponCode: String,
    capturedAt: { type: Date, required: true },
    reminderSentAt: { type: Date, default: null },
    restoreTokenHash: { type: String, index: true },
    // Kept in plain form so that every reminder ever sent to this address carries a working link.
    // All it can do is stop the emails.
    unsubscribeToken: { type: String, required: true, unique: true },
    unsubscribed: { type: Boolean, default: false }, // never reset
  },
  { timestamps: true }
);
abandonedCartSchema.index({ reminderSentAt: 1, capturedAt: 1 });

export const AbandonedCart = mongoose.model('AbandonedCart', abandonedCartSchema);
