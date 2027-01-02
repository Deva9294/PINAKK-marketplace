import mongoose, { Schema, type Model } from "mongoose";

const InventoryReservationSchema = new Schema({
  orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, index: true },
  productId: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
  variantId: { type: Schema.Types.ObjectId, default: null },
  sellerId: { type: Schema.Types.ObjectId, ref: "Seller", default: null, index: true },
  quantity: { type: Number, required: true, min: 1, max: 20 },
  status: { type: String, enum: ["reserved", "consumed", "released", "expired"], default: "reserved", index: true },
  expiresAt: { type: Date, required: true, index: true },
  consumedAt: { type: Date, default: null },
  releasedAt: { type: Date, default: null },
  releaseReason: { type: String, trim: true, maxlength: 160, default: "" }
}, { timestamps: true, versionKey: false });

InventoryReservationSchema.index({ status: 1, expiresAt: 1 });
InventoryReservationSchema.index({ orderId: 1, productId: 1, variantId: 1 });
const InventoryReservation = (mongoose.models.InventoryReservation as Model<any>) ||
  mongoose.model("InventoryReservation", InventoryReservationSchema);
export default InventoryReservation;
