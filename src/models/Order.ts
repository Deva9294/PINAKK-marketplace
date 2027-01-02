import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const OrderItemSchema = new Schema({
  productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
  variantId: { type: Schema.Types.ObjectId, default: null },
  variantSku: { type: String, trim: true, uppercase: true, maxlength: 80, default: "" },
  variantAttributes: { type: Map, of: String, default: {} },
  name: { type: String, required: true, trim: true, maxlength: 160 },
  image: { type: String, default: "", maxlength: 2000 },
  unitPrice: { type: Number, required: true, min: 0 },
  gstRate: { type: Number, min: 0, max: 100 },
  hsnCode: { type: String, trim: true, maxlength: 8, default: "" },
  quantity: { type: Number, required: true, min: 1, max: 20 },
  // Seller-local fulfilment state; legacy orders safely default to pending.
  sellerFulfillmentStatus: { type: String, enum: ["pending", "accepted", "processing", "ready"], default: "pending" },
  sellerStatusHistory: [{
    status: { type: String, enum: ["pending", "accepted", "processing", "ready"], required: true },
    note: { type: String, trim: true, maxlength: 240, default: "" },
    createdAt: { type: Date, default: Date.now }
  }],
}, { _id: false });

const OrderSchema = new Schema({
  orderNumber: { type: String, required: true, unique: true, index: true },
  customerUserId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
  customer: {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, required: true, trim: true, maxlength: 16 },
    email: { type: String, trim: true, lowercase: true, maxlength: 254 },
  },
  fulfillmentMethod: { type: String, enum: ["pickup", "delivery"], required: true },
  address: {
    line1: { type: String, trim: true, maxlength: 200 },
    line2: { type: String, trim: true, maxlength: 200 },
    city: { type: String, trim: true, maxlength: 100 },
    state: { type: String, trim: true, maxlength: 100 },
    postalCode: { type: String, trim: true, maxlength: 10 },
    lat: { type: Number, min: -90, max: 90 },
    lng: { type: Number, min: -180, max: 180 },
  },
  items: { type: [OrderItemSchema], required: true, validate: [(v: unknown[]) => v.length > 0 && v.length <= 50, "Order must contain 1–50 items"] },
  subtotal: { type: Number, required: true, min: 0 },
  invoiceNumber: { type: String, trim: true, maxlength: 40, index: true },
  taxableValue: { type: Number, default: 0, min: 0 },
  taxTotal: { type: Number, default: 0, min: 0 },
  pricesIncludeGst: { type: Boolean, default: true },
  deliveryFee: { type: Number, required: true, default: 0, min: 0 },
  couponCode: { type: String, trim: true, uppercase: true, maxlength: 32, default: "" },
  discount: { type: Number, default: 0, min: 0 },
  total: { type: Number, required: true, min: 0 },
  deliveryBoyId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
  status: { type: String, enum: ["pending", "confirmed", "processing", "ready", "accepted", "shipped", "delivered", "cancelled"], default: "pending", index: true },
  statusHistory: [{
    status: { type: String, enum: ["pending", "confirmed", "processing", "ready", "accepted", "shipped", "delivered", "cancelled"], required: true },
    note: { type: String, trim: true, maxlength: 240, default: "" },
    actorRole: { type: String, enum: ["system", "admin", "customer", "delivery"], default: "system" },
    actorId: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now }
  }],
  deliveryOtpHash: { type: String, default: "" },
  deliveryOtpExpiresAt: { type: Date, default: null },
  deliveryOtpAttempts: { type: Number, default: 0 },
  deliveryOtpVerifiedAt: { type: Date, default: null },
  paymentStatus: { type: String, enum: ["unpaid", "paid", "refunded"], default: "unpaid" },
  paymentMethod: { type: String, enum: ["pay-at-store", "cash-on-delivery", "razorpay"], default: "pay-at-store" },
  customerNote: { type: String, trim: true, maxlength: 500 },
}, { timestamps: true, versionKey: false });

OrderSchema.index({ "customer.phone": 1, createdAt: -1 });
OrderSchema.index({ customerUserId: 1, createdAt: -1 });
export type OrderDocument = InferSchemaType<typeof OrderSchema>;
const Order = (mongoose.models.Order as Model<OrderDocument>) || mongoose.model<OrderDocument>("Order", OrderSchema);
export default Order;
