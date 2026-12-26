import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, index: true },
    sku: { type: String, required: true, unique: true },
    type: { type: String, enum: ['pen', 'giftbox', 'accessory'], default: 'pen' },
    name: { type: String, required: true }, // "Beaklet Kyoto"
    city: { type: String, required: true }, // "Kyoto" (short display name)
    key: { type: String, required: true }, // "kyoto": used for media file names
    order: { type: Number, default: 0 }, // position in the collection
    // Prices are stored in paise (1/100 rupee) and INCLUDE GST, exactly as shown to customers.
    pricePaise: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    ink: { type: String, default: '#2C45C4' }, // accent colour for this edition
    inkForeground: String, // text colour that stays readable on top of `ink`
    cardCta: String,
    tagline: String,
    shortDescription: String,
    details: [String], // "The details" paragraphs
    story: [String], // "The story" paragraphs
    category: String,
    nibs: [{ code: String, label: String }],
    images: {
      main: String, // cut-out pen on transparent background
      pdp: String, // square product photo
      cover: String, // card cover
      map: String, // city map print
    },
    model3d: String, // .glb file for the 3D viewer
    // Only "published" products are in the shop. Deleting in admin means "archived", so old orders keep their link.
    status: { type: String, enum: ['draft', 'published', 'archived'], default: 'draft' },
    comingSoon: { type: Boolean, default: false }, // shown, but cannot be bought yet
    inStock: { type: Boolean, default: true }, // manual "sold out" switch
    trackStock: { type: Boolean, default: false }, // when on, `stock` is counted down by orders
    stock: { type: Number, default: 0 },
    // Pens taken off the shelf by orders not yet sent: lets a crash be repaired. See lib/stock.js.
    holds: { type: [{ order: mongoose.Schema.Types.ObjectId, quantity: Number, at: Date }], select: false },
    lowStockAt: { type: Number, default: 5 },
    weightGrams: Number,
    dimensionsCm: { l: Number, w: Number, h: Number },
    preOrder: { enabled: { type: Boolean, default: false }, availableOn: Date },
    reviewsEnabled: { type: Boolean, default: true },
    wpId: Number, // the product's id in the old WordPress shop, for importing old orders
  },
  { timestamps: true }
);

export const Product = mongoose.model('Product', productSchema);
