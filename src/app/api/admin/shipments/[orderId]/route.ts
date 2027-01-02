import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { connectToDatabase } from "@/lib/mongodb";
import Order from "@/models/Order";
import Shipment from "@/models/Shipment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const text = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";

export async function GET(request: NextRequest, context: { params: Promise<{ orderId: string }> }) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const { orderId } = await context.params;
  if (!mongoose.isValidObjectId(orderId)) return NextResponse.json({ ok: false, error: "Invalid order ID" }, { status: 400 });
  try {
    await connectToDatabase();
    const shipment = await Shipment.findOne({ orderId }).lean();
    return NextResponse.json({ ok: true, shipment: shipment || null });
  } catch (error) {
    console.error("GET /api/admin/shipments failed:", error);
    return NextResponse.json({ ok: false, error: "Could not load shipment details" }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ orderId: string }> }) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const { orderId } = await context.params;
  if (!mongoose.isValidObjectId(orderId)) return NextResponse.json({ ok: false, error: "Invalid order ID" }, { status: 400 });
  let body: any;
  try { body = await request.json(); } catch { return NextResponse.json({ ok: false, error: "Invalid request body" }, { status: 400 }); }

  const carrier = text(body?.carrier, 100);
  const trackingNumber = text(body?.trackingNumber, 120);
  const trackingUrl = text(body?.trackingUrl, 2000);
  const status = text(body?.status, 40);
  const requestedMethod = text(body?.method, 20);
  const methods = ["local-rider", "courier", "pickup"];
  const statuses = ["pending", "assigned", "picked_up", "in_transit", "out_for_delivery", "delivered", "failed", "cancelled", "returned"];
  if (requestedMethod && !methods.includes(requestedMethod)) return NextResponse.json({ ok: false, error: "Invalid shipment method" }, { status: 400 });
  if (status && !statuses.includes(status)) return NextResponse.json({ ok: false, error: "Invalid shipment status" }, { status: 400 });
  if (trackingUrl) {
    try { const url = new URL(trackingUrl); if (url.protocol !== "https:") throw new Error("https required"); }
    catch { return NextResponse.json({ ok: false, error: "Tracking URL must be a valid HTTPS link" }, { status: 400 }); }
  }
  let estimatedDeliveryAt: Date | null | undefined;
  if (body?.estimatedDeliveryAt !== undefined) {
    if (body.estimatedDeliveryAt === null || body.estimatedDeliveryAt === "") estimatedDeliveryAt = null;
    else {
      const parsed = new Date(body.estimatedDeliveryAt);
      if (Number.isNaN(parsed.getTime())) return NextResponse.json({ ok: false, error: "Invalid estimated delivery date" }, { status: 400 });
      estimatedDeliveryAt = parsed;
    }
  }
  if (!carrier && !trackingNumber && !trackingUrl && !status && !requestedMethod && estimatedDeliveryAt === undefined) {
    return NextResponse.json({ ok: false, error: "Provide at least one shipment field to update" }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const order = await Order.findById(orderId).select("_id orderNumber fulfillmentMethod status deliveryBoyId paymentStatus").lean();
    if (!order) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
    if (order.fulfillmentMethod !== "delivery" || !["ready", "accepted", "shipped", "delivered"].includes(order.status)) {
      return NextResponse.json({ ok: false, error: "Shipment details can only be updated for delivery orders that are ready or in progress" }, { status: 409 });
    }
    // Shipment metadata must never bypass the authoritative order/delivery workflow.
    // Only the delivery partner's OTP-verified order transition can make an order delivered.
    if (status === "delivered" && order.status !== "delivered") {
      return NextResponse.json({ ok: false, error: "Mark the order delivered through the delivery workflow after customer OTP verification. Shipment status cannot complete an order." }, { status: 409 });
    }
    if (["picked_up", "in_transit", "out_for_delivery"].includes(status) && order.status !== "shipped") {
      return NextResponse.json({ ok: false, error: "Shipment can move in transit only after the order is marked shipped by its assigned delivery partner." }, { status: 409 });
    }
    if (status === "assigned" && !["ready", "accepted"].includes(order.status)) {
      return NextResponse.json({ ok: false, error: "A shipment can be assigned only while the order is ready or accepted." }, { status: 409 });
    }
    if (status === "pending" && order.status !== "ready") {
      return NextResponse.json({ ok: false, error: "A pending shipment is valid only while the order is ready for dispatch." }, { status: 409 });
    }
    if (["failed", "cancelled", "returned"].includes(status)) {
      return NextResponse.json({ ok: false, error: "Use the order cancellation or returns workflow to record this outcome; shipment metadata cannot change the order lifecycle." }, { status: 409 });
    }
    const existing = await Shipment.findOne({ orderId }).select("_id method").lean();
    const method = requestedMethod || existing?.method || (carrier || trackingNumber ? "courier" : "local-rider");
    const set: Record<string, unknown> = { method };
    if (body.carrier !== undefined) set.carrier = carrier;
    if (body.trackingNumber !== undefined) set.trackingNumber = trackingNumber;
    if (body.trackingUrl !== undefined) set.trackingUrl = trackingUrl;
    if (estimatedDeliveryAt !== undefined) set.estimatedDeliveryAt = estimatedDeliveryAt;
    if (status) set.status = status;
    const eventDescription = text(body?.eventDescription, 300);
    const eventLocation = text(body?.eventLocation, 180);
    const update: Record<string, unknown> = {
      $set: set,
      $setOnInsert: { orderId, orderNumber: order.orderNumber, deliveryUserId: order.deliveryBoyId || null }
    };
    if (status || eventDescription) {
      update.$push = { trackingEvents: { status: status || "updated", description: eventDescription || "Shipment details updated by admin", location: eventLocation, occurredAt: new Date(), source: "admin" } };
    }
    const shipment = await Shipment.findOneAndUpdate({ orderId }, update, { new: true, upsert: true, runValidators: true }).lean();
    return NextResponse.json({ ok: true, shipment });
  } catch (error) {
    console.error("PATCH /api/admin/shipments failed:", error);
    return NextResponse.json({ ok: false, error: "Could not update shipment details" }, { status: 503 });
  }
}
