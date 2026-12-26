import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const lineSchema = new mongoose.Schema(
  {
    product: { type: ObjectId, ref: 'Product' }, // may be empty on orders imported from the old shop
    slug: String,
    name: String,
    sku: String,
    nib: String, // nib code, e.g. "EF"
    quantity: { type: Number, required: true, min: 1 },
    unitPricePaise: { type: Number, required: true },
    giftWrap: { type: Boolean, default: false },
    giftNote: { type: String, maxlength: 200 },
    inGiftBox: { type: Boolean, default: false },
    boxId: { type: String, maxlength: 40 }, // lines with the same one are packed together
    preOrder: { type: Boolean, default: false },
  },
  { _id: false }
);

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

export const ORDER_STATUSES = ['pending', 'processing', 'completed', 'on_hold', 'pre_ordered', 'cancelled', 'refunded', 'failed'];

const orderSchema = new mongoose.Schema(
  {
    number: { type: String, required: true, unique: true },
    user: { type: ObjectId, ref: 'User', default: null, index: true },
    // Only hashes are stored: someone who reads the database still cannot open a customer's order link.
    accessTokenHash: String, // the token handed to the browser at checkout
    emailTokenHashes: { type: [String], select: false }, // fresh tokens made for links in later emails
    customer: {
      name: String,
      email: { type: String, required: true, lowercase: true, index: true },
      phone: String,
      phoneKey: String, // the last 10 digits, for the cash-on-delivery limit
    },
    shipping: { type: addressSchema, required: true },
    billing: addressSchema,
    lines: { type: [lineSchema], validate: (v) => v.length > 0 },
    note: String, // written by the customer at checkout
    subtotalPaise: { type: Number, required: true },
    giftWrapPaise: { type: Number, default: 0 },
    discountPaise: { type: Number, default: 0 },
    shippingPaise: { type: Number, default: 0 },
    totalPaise: { type: Number, required: true },
    tax: {
      cgstPaise: { type: Number, default: 0 },
      sgstPaise: { type: Number, default: 0 },
      igstPaise: { type: Number, default: 0 },
    },
    coupon: { code: String, percent: Number },
    paymentMethod: { type: String, enum: ['razorpay', 'cod'], default: 'razorpay' },
    payment: {
      provider: String,
      providerOrderId: { type: String, index: true },
      providerPaymentId: { type: String, index: true },
      paidAt: Date,
    },
    status: { type: String, enum: ORDER_STATUSES, default: 'pending', index: true },
    cancelReason: String, // "unpaid" (expired) or "admin": decides what a late payment may do
    shipment: { courier: String, trackingNumber: String, trackingUrl: String, shippedAt: Date },
    refunds: [
      {
        amountPaise: Number,
        reason: String,
        providerRefundId: String,
        by: String,
        at: Date,
        unconfirmed: Boolean, // asked Razorpay, no clear answer yet
      },
    ],
    failedRefundIds: { type: [String], default: undefined }, // so a late "processed" event cannot add one back
    refundedFrom: String, // the status before "refunded", in case the refund then fails
    refundedPaise: { type: Number, default: 0 },
    notes: [{ text: String, author: String, emailedCustomer: Boolean, at: Date }],
    isPreOrder: { type: Boolean, default: false },
    // What was actually taken off the shelf, so exactly that is given back, exactly once.
    stockTaken: { type: Boolean, default: false },
    stockHeld: [{ _id: false, product: ObjectId, quantity: Number, hold: ObjectId }],
    invoiceNumber: String,
    invoiceSeq: Number, // the running number inside invoiceNumber (not set on imported orders)
    announcedAt: Date, // when the "new order" emails were sent
    wpId: Number,
  },
  { timestamps: true }
);
orderSchema.index({ createdAt: -1 });
orderSchema.index({ 'customer.phoneKey': 1 }); // the cash-on-delivery limit looks orders up by phone
orderSchema.index({ wpId: 1 }); // the importer looks orders up by it. Not unique: an index that fails to build stops invoicing (Order.init)
orderSchema.index({ invoiceSeq: 1 }, { unique: true, partialFilterExpression: { invoiceSeq: { $type: 'number' } } });

export const Order = mongoose.model('Order', orderSchema);
