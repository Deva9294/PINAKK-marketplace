import mongoose, { Schema, type Model } from "mongoose";

const SellerDocumentSchema = new Schema({
  type: { type: String, enum: ["identity", "address", "tax", "bank", "other"], required: true },
  fileUrl: { type: String, required: true, trim: true, maxlength: 2000 },
  status: { type: String, enum: ["submitted", "verified", "rejected"], default: "submitted" },
  reviewNote: { type: String, trim: true, maxlength: 300, default: "" },
  reviewedAt: { type: Date, default: null }
}, { _id: true });

const SellerSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
  storeName: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 140, unique: true },
  description: { type: String, trim: true, maxlength: 2000, default: "" },
  supportEmail: { type: String, trim: true, lowercase: true, maxlength: 254, default: "" },
  supportPhone: { type: String, trim: true, maxlength: 16, default: "" },
  status: { type: String, enum: ["draft", "pending_review", "approved", "rejected", "suspended"], default: "draft", index: true },
  documents: { type: [SellerDocumentSchema], default: [] },
  commissionRate: { type: Number, min: 0, max: 100, default: 0 },
  approvedAt: { type: Date, default: null },
  approvedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  rejectionReason: { type: String, trim: true, maxlength: 500, default: "" },
  active: { type: Boolean, default: false, index: true }
}, { timestamps: true, versionKey: false });

SellerSchema.index({ status: 1, createdAt: -1 });
const Seller = (mongoose.models.Seller as Model<any>) || mongoose.model("Seller", SellerSchema);
export default Seller;
