import mongoose, { Schema, type Model } from "mongoose";

const PaymentEventSchema = new Schema({
  provider: { type: String, enum: ["razorpay"], required: true },
  eventId: { type: String, required: true, trim: true, maxlength: 180 },
  eventType: { type: String, required: true, trim: true, maxlength: 100 },
  paymentId: { type: Schema.Types.ObjectId, ref: "Payment", default: null, index: true },
  orderId: { type: Schema.Types.ObjectId, ref: "Order", default: null, index: true },
  payloadHash: { type: String, trim: true, maxlength: 128, default: "" },
  status: { type: String, enum: ["received", "processed", "ignored", "failed"], default: "received", index: true },
  processedAt: { type: Date, default: null },
  errorMessage: { type: String, trim: true, maxlength: 500, default: "" }
}, { timestamps: true, versionKey: false });

PaymentEventSchema.index({ provider: 1, eventId: 1 }, { unique: true });
const PaymentEvent = (mongoose.models.PaymentEvent as Model<any>) ||
  mongoose.model("PaymentEvent", PaymentEventSchema);
export default PaymentEvent;
