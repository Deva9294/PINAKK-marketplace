import mongoose, { Schema, type Model } from "mongoose";

const PointSchema = new Schema({
  type: { type: String, enum: ["Point"], default: "Point", required: true },
  coordinates: {
    type: [Number],
    validate: {
      validator: (value: number[]) => Array.isArray(value) && value.length === 2 &&
        Number.isFinite(value[0]) && Number.isFinite(value[1]) &&
        value[0] >= -180 && value[0] <= 180 && value[1] >= -90 && value[1] <= 90,
      message: "Coordinates must be [longitude, latitude]"
    }
  }
}, { _id: false });

const HubSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  code: { type: String, required: true, trim: true, uppercase: true, maxlength: 32, unique: true },
  address: { type: String, required: true, trim: true, maxlength: 300 },
  city: { type: String, required: true, trim: true, maxlength: 100 },
  state: { type: String, required: true, trim: true, maxlength: 100 },
  postalCode: { type: String, trim: true, match: /^\d{6}$/ },
  location: { type: PointSchema, default: undefined },
  serviceRadiusKm: { type: Number, min: 0, default: 30 },
  active: { type: Boolean, default: false, index: true },
  locationVerifiedAt: { type: Date, default: null },
  locationVerifiedBy: { type: Schema.Types.ObjectId, ref: "User", default: null }
}, { timestamps: true, versionKey: false });

HubSchema.index({ location: "2dsphere" });
HubSchema.index({ active: 1, city: 1, state: 1 });
const Hub = (mongoose.models.Hub as Model<any>) || mongoose.model("Hub", HubSchema);
export default Hub;
