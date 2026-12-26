import mongoose from 'mongoose';

// There is only ever one settings document (_id "shop"). Anything not saved here uses the default in lib/settings.js.
const settingSchema = new mongoose.Schema(
  {
    _id: String,
    storeName: String,
    storeEmail: String,
    phone: String,
    address: { type: [String], default: undefined },
    gstin: String,
    codEnabled: Boolean,
    freeShippingLabel: String,
    unpaidMinutes: Number,
    cartReminders: Boolean,
  },
  { timestamps: true }
);
export const Setting = mongoose.model('Setting', settingSchema);
