import mongoose, { Schema, type Model } from "mongoose";

const CouponRedemptionSchema = new Schema({
  couponId: { type: Schema.Types.ObjectId, ref: "Coupon", required: true, index: true },
  customerUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, index: true },
  code: { type: String, required: true, trim: true, uppercase: true, maxlength: 32 },
  discountAmount: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ["applied", "reversed"], default: "applied", index: true },
  reversedAt: { type: Date, default: null }
}, { timestamps: true, versionKey: false });

CouponRedemptionSchema.index({ couponId: 1, orderId: 1 }, { unique: true });
CouponRedemptionSchema.index({ couponId: 1, customerUserId: 1, status: 1 });
const CouponRedemption = (mongoose.models.CouponRedemption as Model<any>) ||
  mongoose.model("CouponRedemption", CouponRedemptionSchema);
export default CouponRedemption;
