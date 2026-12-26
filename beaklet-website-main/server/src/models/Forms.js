import mongoose from 'mongoose';

// Newsletter sign-ups and "notify me when the next Beaklet launches".
const subscriberSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    list: { type: String, enum: ['newsletter', 'launch'], required: true },
  },
  { timestamps: true }
);
subscriberSchema.index({ email: 1, list: 1 }, { unique: true });
export const Subscriber = mongoose.model('Subscriber', subscriberSchema);

// Contact form and refund / return requests.
const messageSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['contact', 'return'], required: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 200 },
    phone: { type: String, trim: true, maxlength: 40 },
    orderNumber: { type: String, trim: true, maxlength: 60 },
    subject: { type: String, trim: true, maxlength: 200 }, // the topic chosen on the contact form
    product: { type: String, trim: true, maxlength: 120 }, // returns only
    reason: { type: String, trim: true, maxlength: 200 }, // returns only
    message: { type: String, trim: true, maxlength: 5000, default: '' },
    photos: [String], // file names in uploads/returns (private)
    handled: { type: Boolean, default: false },
  },
  { timestamps: true }
);
messageSchema.index({ createdAt: -1 });
export const Message = mongoose.model('Message', messageSchema);
