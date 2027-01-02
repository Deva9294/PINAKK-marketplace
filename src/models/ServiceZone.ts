import mongoose, { Schema, type Model } from "mongoose";

const ServiceZoneSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  hubId: { type: Schema.Types.ObjectId, ref: "Hub", required: true, index: true },
  type: { type: String, enum: ["local-express", "pan-india-courier"], required: true, index: true },
  radiusKm: { type: Number, min: 0, default: null },
  pincodes: {
    type: [String],
    default: [],
    validate: [(values: string[]) => values.every(value => /^\d{6}$/.test(value)), "PIN codes must contain six digits"]
  },
  carrierCodes: { type: [String], default: [] },
  active: { type: Boolean, default: false, index: true },
  priority: { type: Number, min: 0, default: 100 },
  notes: { type: String, trim: true, maxlength: 500, default: "" }
}, { timestamps: true, versionKey: false });

ServiceZoneSchema.index({ hubId: 1, active: 1, type: 1 });
ServiceZoneSchema.index({ pincodes: 1, active: 1 });
const ServiceZone = (mongoose.models.ServiceZone as Model<any>) || mongoose.model("ServiceZone", ServiceZoneSchema);
export default ServiceZone;
