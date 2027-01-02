import mongoose, { Schema, type Model } from "mongoose";

const SellerLedgerSchema = new Schema({
  sellerId: { type: Schema.Types.ObjectId, ref: "Seller", required: true, index: true },
  orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, index: true },
  orderItemKey: { type: String, required: true, trim: true, maxlength: 100 },
  entryType: { type: String, enum: ["sale", "commission", "refund", "adjustment", "payout"], required: true },
  grossAmount: { type: Number, required: true, min: 0, default: 0 },
  commissionAmount: { type: Number, required: true, min: 0, default: 0 },
  netAmount: { type: Number, required: true },
  currency: { type: String, enum: ["INR"], default: "INR" },
  status: { type: String, enum: ["pending", "available", "settled", "reversed"], default: "pending", index: true },
  settlementReference: { type: String, trim: true, maxlength: 160, default: "" },
  availableAt: { type: Date, default: null },
  settledAt: { type: Date, default: null },
  note: { type: String, trim: true, maxlength: 300, default: "" }
}, { timestamps: true, versionKey: false });

SellerLedgerSchema.index({ sellerId: 1, createdAt: -1 });
SellerLedgerSchema.index({ orderId: 1, orderItemKey: 1, entryType: 1 }, { unique: true });
const SellerLedger = (mongoose.models.SellerLedger as Model<any>) ||
  mongoose.model("SellerLedger", SellerLedgerSchema);
export default SellerLedger;
