import mongoose from 'mongoose';

const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    percent: { type: Number, required: true, min: 1, max: 100 },
    active: { type: Boolean, default: true },
    expiresAt: Date,
    perCustomer: { type: Number, default: 1, min: 1 },
    group: { type: String, trim: true, uppercase: true }, // coupons in one group share the per-customer allowance
    usedCount: { type: Number, default: 0 },
    description: String,
  },
  { timestamps: true }
);
export const Coupon = mongoose.model('Coupon', couponSchema);

// One row per "this customer has used this coupon". The unique index is what stops two orders
// placed at the same moment from both getting the discount: the database lets only one insert win.
const claimSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    order: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    coupon: { type: mongoose.Schema.Types.ObjectId, required: true },
  },
  { timestamps: true }
);
export const CouponClaim = mongoose.model('CouponClaim', claimSchema);
