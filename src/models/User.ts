import mongoose, { Schema, type Model } from "mongoose";

const UserSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, trim: true, lowercase: true, maxlength: 254, sparse: true, unique: true },
  phone: { type: String, required: true, trim: true, unique: true, maxlength: 16 },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ["customer", "delivery"], default: "customer", index: true },
  active: { type: Boolean, default: true },
  loginOtpHash: { type: String, default: "" },
  loginOtpExpiresAt: { type: Date, default: null },
  loginOtpAttempts: { type: Number, default: 0 },
  passwordResetOtpHash: { type: String, default: "" },
  passwordResetOtpExpiresAt: { type: Date, default: null },
  passwordResetOtpAttempts: { type: Number, default: 0 },
  passwordResetRequestedAt: { type: Date, default: null },
  addresses: [{ label: String, line1: String, line2: String, city: String, state: String, postalCode: String, isDefault: Boolean }],
  wishlist: [{ type: Schema.Types.ObjectId, ref: "Product" }],
  deliveryProfile: { city: { type: String, trim: true, maxlength: 100 }, vehicleType: { type: String, enum: ["bicycle","motorcycle","scooter","car","other"] }, vehicleNumber: { type: String, trim: true, uppercase: true, maxlength: 20 }, emergencyContact: { type: String, trim: true, maxlength: 16 }, verifiedAt: { type: Date } },
}, { timestamps: true, versionKey: false });

const User = (mongoose.models.User as Model<any>) || mongoose.model("User", UserSchema);
export default User;
