import mongoose from 'mongoose';

// Only the SHA-256 of a token is stored: a leaked database cannot be used to sign in.
const sessionSchema = new mongoose.Schema(
  {
    tokenHash: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);
// MongoDB deletes expired sessions by itself.
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const Session = mongoose.model('Session', sessionSchema);

// One-time links sent by email: "set your password" (new account) and "reset your password".
const loginLinkSchema = new mongoose.Schema(
  {
    tokenHash: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    email: { type: String, required: true }, // where it was sent: it proves that inbox and no other
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);
loginLinkSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const LoginLink = mongoose.model('LoginLink', loginLinkSchema);
