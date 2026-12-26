import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    // Set only when the writer was signed in. It is what makes "verified" possible.
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 200 }, // never shown publicly
    rating: { type: Number, required: true, min: 1, max: 5 },
    text: { type: String, required: true, trim: true, maxlength: 2000 },
    // Nothing appears on the shop until the owner approves it.
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    wpId: Number, // set when imported from the old site
  },
  { timestamps: true }
);
reviewSchema.index({ product: 1, status: 1, createdAt: -1 });

export const Review = mongoose.model('Review', reviewSchema);
