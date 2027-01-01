import mongoose, { Schema, type Model } from "mongoose";

const ReviewSchema = new Schema({
  productId: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
  orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, index: true },
  customerUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  customerName: { type: String, required: true, trim: true, maxlength: 100 },
  rating: { type: Number, required: true, min: 1, max: 5 },
  title: { type: String, trim: true, maxlength: 100, default: "" },
  comment: { type: String, trim: true, maxlength: 1200, default: "" },
  verifiedPurchase: { type: Boolean, default: true },
  status: { type: String, enum: ["published", "hidden"], default: "published", index: true }
}, { timestamps: true, versionKey: false });

ReviewSchema.index({ productId: 1, orderId: 1 }, { unique: true });
ReviewSchema.index({ productId: 1, status: 1, createdAt: -1 });

const Review = (mongoose.models.Review as Model<any>) || mongoose.model("Review", ReviewSchema);
export default Review;
