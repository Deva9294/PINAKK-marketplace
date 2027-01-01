import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const BannerSchema = new Schema({
  title: { type: String, trim: true, maxlength: 160, default: "" },
  subtitle: { type: String, trim: true, maxlength: 500, default: "" },
  eyebrow: { type: String, trim: true, maxlength: 100, default: "FEATURED AT PINAKK" },
  image: { type: String, required: true, trim: true, maxlength: 2000 },
  mobileImage: { type: String, trim: true, maxlength: 2000, default: "" },
  alt: { type: String, trim: true, maxlength: 200, default: "PINAKK featured collection" },
  buttonLabel: { type: String, trim: true, maxlength: 60, default: "Explore collection" },
  link: { type: String, trim: true, maxlength: 500, default: "/products" },
  active: { type: Boolean, default: true, index: true },
  displayOrder: { type: Number, default: 0, min: 0, index: true }
}, { timestamps: true, versionKey: false });

BannerSchema.index({ active: 1, displayOrder: 1 });
export type BannerDocument = InferSchemaType<typeof BannerSchema>;
const Banner = (mongoose.models.Banner as Model<BannerDocument>) || mongoose.model<BannerDocument>("Banner", BannerSchema);
export default Banner;
