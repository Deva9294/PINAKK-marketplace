import mongoose, { Schema, type Model } from "mongoose";

const TrackingEventSchema = new Schema({
  status: { type: String, required: true, trim: true, maxlength: 60 },
  description: { type: String, trim: true, maxlength: 300, default: "" },
  location: { type: String, trim: true, maxlength: 180, default: "" },
  occurredAt: { type: Date, required: true, default: Date.now },
  source: { type: String, enum: ["system", "admin", "rider", "carrier"], default: "system" }
}, { _id: false });

const ShipmentSchema = new Schema({
  orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, unique: true },
  orderNumber: { type: String, required: true, trim: true, index: true },
  method: { type: String, enum: ["local-rider", "courier", "pickup"], required: true },
  status: { type: String, enum: ["pending", "assigned", "picked_up", "in_transit", "out_for_delivery", "delivered", "failed", "cancelled", "returned"], default: "pending", index: true },
  hubId: { type: Schema.Types.ObjectId, ref: "Hub", default: null, index: true },
  deliveryUserId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
  carrier: { type: String, trim: true, maxlength: 100, default: "" },
  trackingNumber: { type: String, trim: true, maxlength: 120, default: "" },
  trackingUrl: { type: String, trim: true, maxlength: 2000, default: "" },
  estimatedDeliveryAt: { type: Date, default: null },
  shippedAt: { type: Date, default: null },
  deliveredAt: { type: Date, default: null },
  trackingEvents: { type: [TrackingEventSchema], default: [] }
}, { timestamps: true, versionKey: false });

ShipmentSchema.index({ carrier: 1, trackingNumber: 1 }, { sparse: true });
ShipmentSchema.index({ status: 1, updatedAt: -1 });
const Shipment = (mongoose.models.Shipment as Model<any>) || mongoose.model("Shipment", ShipmentSchema);
export default Shipment;
