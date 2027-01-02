import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { connectToDatabase } from "@/lib/mongodb";
import Order from "@/models/Order";
import Product from "@/models/Product";
import StockMovement from "@/models/StockMovement";
import { generateOtp, hashOtp, sendOtpEmail } from "@/lib/otp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const allowed = ["pending", "confirmed", "processing", "ready", "accepted", "shipped", "delivered", "cancelled"];
const transitions: Record<string, string[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["ready", "shipped", "cancelled"],
  ready: ["accepted", "shipped", "delivered", "cancelled"],
  accepted: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) return NextResponse.json({ ok: false, error: "Invalid order ID" }, { status: 400 });
  let body: any;
  try { body = await request.json(); } catch { return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 }); }
  if (!body || typeof body !== "object") return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  if (body.paymentStatus === "paid") {
    try {
      await connectToDatabase();
      const current = await Order.findById(id).select("orderNumber fulfillmentMethod paymentMethod paymentStatus status customer.email deliveryOtpHash deliveryOtpExpiresAt deliveryOtpAttempts").lean();
      if (!current) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
      if (current.fulfillmentMethod !== "pickup") return NextResponse.json({ ok: false, error: "Only store pickup cash payments can be marked paid by admin here." }, { status: 409 });
      if (current.paymentStatus === "paid" && current.status === "delivered") return NextResponse.json({ ok: true, alreadyPaid: true, paymentStatus: "paid", status: "delivered" });
      if (current.status !== "ready") return NextResponse.json({ ok: false, error: "Pickup order must be Ready before customer collection." }, { status: 409 });
      if (current.deliveryOtpAttempts >= 5) return NextResponse.json({ ok: false, error: "Too many incorrect OTP attempts. Resend a new OTP." }, { status: 429 });
      const code = typeof body.otp === "string" ? body.otp.trim() : "";
      if (!/^[0-9]{6}$/.test(code) || !current.deliveryOtpHash || !current.deliveryOtpExpiresAt || new Date(current.deliveryOtpExpiresAt).getTime() < Date.now()) return NextResponse.json({ ok: false, error: "A valid, unexpired customer pickup OTP is required." }, { status: 400 });
      if (hashOtp(code, "order:" + id) !== current.deliveryOtpHash) {
        await Order.updateOne({ _id: id, status: "ready" }, { $inc: { deliveryOtpAttempts: 1 } });
        return NextResponse.json({ ok: false, error: "Incorrect pickup OTP." }, { status: 400 });
      }
      const paid = await Order.findOneAndUpdate(
        { _id: id, fulfillmentMethod: "pickup", status: "ready", paymentStatus: "unpaid", deliveryOtpHash: current.deliveryOtpHash },
        { $set: { paymentStatus: "paid", status: "delivered", deliveryOtpHash: "", deliveryOtpVerifiedAt: new Date() }, $push: { statusHistory: { $each: [{ status: "delivered", note: "Customer pickup OTP verified; cash received and Payment Done by store admin", actorRole: "admin", actorId: "admin", createdAt: new Date() }] } } },
        { new: true, runValidators: true }
      ).select("orderNumber paymentStatus fulfillmentMethod status").lean();
      if (!paid) return NextResponse.json({ ok: false, error: "Order changed while confirming pickup. Refresh and try again." }, { status: 409 });
      return NextResponse.json({ ok: true, order: paid });
    } catch (error) {
      console.error("PATCH /api/admin/orders pickup handover failed:", error);
      return NextResponse.json({ ok: false, error: "Could not verify pickup handover" }, { status: 503 });
    }
  }
  if (!allowed.includes(body.status)) return NextResponse.json({ ok: false, error: "Invalid order status" }, { status: 400 });

  let dbSession: mongoose.ClientSession | null = null;
  let result: any = null;
  let failure: "not_found" | "transition" | "paid_order" | "seller_items_not_ready" | null = null;
  try {
    await connectToDatabase();
    const session = await mongoose.startSession();
    dbSession = session;
    await session.withTransaction(async () => {
      const order = await Order.findById(id).session(session);
      if (!order) { failure = "not_found"; return; }
      if (!transitions[order.status]?.includes(body.status)) { failure = "transition"; return; }
      // Seller-owned items must be individually marked ready before the admin
      // can move a mixed order into the shared ready/handover stage.
      if (body.status === "ready") {
        const sellerProducts = await Product.find({
          _id: { $in: order.items.map((item: any) => item.productId) },
          sellerId: { $ne: null }
        }).select("_id").session(session).lean();
        const sellerProductIds = new Set(sellerProducts.map((product: any) => String(product._id)));
        const blockedItems = order.items.filter((item: any) =>
          sellerProductIds.has(String(item.productId)) && (item.sellerFulfillmentStatus || "pending") !== "ready"
        );
        if (blockedItems.length) {
          failure = "seller_items_not_ready";
          return;
        }
      }
      // A paid order must go through the refund workflow before cancellation.
      // Restocking a captured order without reversing its payment creates a loss.
      if (body.status === "cancelled" && order.paymentStatus === "paid") {
        failure = "paid_order";
        return;
      }

      if (body.status === "cancelled") {
        // Restore reserved inventory and write its audit trail in the same
        // transaction as cancellation, so retries cannot double-restock.
        for (const item of order.items) {
          const product = await Product.findOneAndUpdate(
            { _id: item.productId },
            { $inc: { stock: item.quantity } },
            { new: false, session, projection: { name: 1, stock: 1 } }
          ).lean();
          if (!product) throw new Error("A cancelled order references a missing product");
          await StockMovement.create([{
            productId: item.productId,
            productName: product.name || item.name,
            type: "order_rollback",
            quantity: item.quantity,
            beforeStock: product.stock,
            afterStock: product.stock + item.quantity,
            reference: order.orderNumber,
            note: "Inventory restored after order cancellation"
          }], { session: dbSession });
        }
      }

      order.status = body.status;
      order.statusHistory.push({status:body.status,note:"Order status updated by store admin",actorRole:"admin",actorId:"admin",createdAt:new Date()});
      await order.save({ session });
      result = { id: order.id, orderNumber: order.orderNumber, status: order.status, updatedAt: order.updatedAt };
    });
    if (failure === "not_found") return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
    if (failure === "transition") return NextResponse.json({ ok: false, error: "This order status transition is not allowed" }, { status: 409 });
    if (failure === "seller_items_not_ready") return NextResponse.json({ ok: false, error: "Every seller-owned item must be marked Ready by its seller before the order can move to Ready." }, { status: 409 });
    if (failure === "paid_order") return NextResponse.json({ ok: false, error: "This order has a captured payment. Process the refund before cancelling it." }, { status: 409 });
    if (!result) return NextResponse.json({ ok: false, error: "Could not update order" }, { status: 503 });
    if (body.status === "ready") {
      const order = await Order.findById(id).select("customer.email fulfillmentMethod orderNumber deliveryOtpHash").lean();
      if (order?.customer?.email) {
        const code = generateOtp();
        await Order.updateOne({ _id: id, status: "ready" }, { $set: { deliveryOtpHash: hashOtp(code, "order:" + id), deliveryOtpExpiresAt: new Date(Date.now() + 10 * 60 * 1000), deliveryOtpAttempts: 0, deliveryOtpVerifiedAt: null } });
        try { await sendOtpEmail(order.customer.email, code, order.fulfillmentMethod === "pickup" ? "pickup" : "delivery"); }
        catch (error) { console.error("Order handover OTP email failed", error); return NextResponse.json({ ok: false, error: "Order is ready, but OTP email failed. Check Resend configuration and retry OTP." }, { status: 503 }); }
      } else {
        return NextResponse.json({ ok: false, error: "Order is ready but has no customer email for handover OTP." }, { status: 409 });
      }
    }
    return NextResponse.json({ ok: true, order: result });
  } catch (error) {
    console.error("PATCH /api/admin/orders failed:", error);
    return NextResponse.json({ ok: false, error: "Could not update order. Verify MongoDB transaction support and server logs." }, { status: 503 });
  } finally {
    if (dbSession) await dbSession.endSession();
  }
}
