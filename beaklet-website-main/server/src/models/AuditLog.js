import mongoose from 'mongoose';

// Who changed what in the back office. Written only by the server; there is no route that edits or deletes it.
const auditSchema = new mongoose.Schema(
  {
    at: { type: Date, default: Date.now },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    actorEmail: String,
    action: { type: String, required: true }, // "product.update", "order.refund" …
    entity: String,
    entityId: String,
    label: String, // what a person would call it: order number, product name, coupon code
    changes: mongoose.Schema.Types.Mixed, // { field: [before, after] } or details
    ip: String,
  },
  { versionKey: false }
);
auditSchema.index({ at: -1 });
auditSchema.index({ entity: 1, entityId: 1, at: -1 });

export const AuditLog = mongoose.model('AuditLog', auditSchema);
