import mongoose from 'mongoose';

// The same address shape the checkout uses (see docs/API.md), so it can be pre-filled as it is.
const addressSchema = new mongoose.Schema(
  {
    firstName: String,
    lastName: String,
    line1: String,
    line2: String,
    city: String,
    state: String,
    pincode: String,
    phone: String,
    country: { type: String, default: 'IN' },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 200 },
    // Empty until the person sets a password through the emailed link.
    passwordHash: { type: String },
    firstName: { type: String, trim: true, default: '', maxlength: 80 },
    lastName: { type: String, trim: true, default: '', maxlength: 80 },
    role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
    shipping: addressSchema,
    billing: addressSchema,
    // True once they have opened a link we sent to this address. Old guest orders are only shown after that.
    emailVerified: { type: Boolean, default: false },
    // Two-step sign-in for admins. The authenticator key is encrypted; recovery codes are hashes.
    mfa: {
      enabled: { type: Boolean, default: false },
      secret: { type: String, select: false },
      pendingSecret: { type: String, select: false },
      recoveryCodes: { type: [String], select: false, default: undefined },
      lastStep: { type: Number, select: false }, // the last code used, so it cannot be used again
      failures: { type: Number, select: false },
      lockedUntil: { type: Date, select: false },
    },
  },
  { timestamps: true }
);

/** The only fields the browser ever gets. The password hash must never leave the server. */
userSchema.methods.toPublic = function toPublic() {
  const admin = this.role === 'admin' ? { twoStep: Boolean(this.mfa?.enabled) } : {};
  return { id: String(this._id), email: this.email, firstName: this.firstName, lastName: this.lastName, role: this.role, ...admin };
};

export const User = mongoose.model('User', userSchema);
