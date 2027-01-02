import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { readUserSession } from "@/lib/user-auth";
import Order from "@/models/Order";
import User from "@/models/User";
import { phoneLookupValues } from "@/lib/user-auth";
import DeliveryLocation from "@/models/DeliveryLocation";
import Shipment from "@/models/Shipment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const session = await readUserSession(request);
  if (!session || session.role !== "customer") return NextResponse.json({ ok: false, error: "Please sign in to track your order" }, { status: 401 });
  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) return NextResponse.json({ ok: false, error: "Invalid order" }, { status: 400 });
  try {
    await connectToDatabase();
    const account = await User.findById(session.id).select("phone").lean() as { phone?: string } | null;
    if (!account?.phone) return NextResponse.json({ ok: false, error: "Customer account not found" }, { status: 404 });
    const order = await Order.findOne({
      _id: id,
      $or: [
        { customerUserId: session.id },
        { customerUserId: null, "customer.phone": { $in: phoneLookupValues(account.phone) } }
      ]
    }).select("orderNumber status fulfillmentMethod deliveryBoyId address items.name items.quantity items.sellerFulfillmentStatus").lean();
    if (!order) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
    const shipment = await Shipment.findOne({ orderId: id }).select("method status carrier trackingNumber trackingUrl estimatedDeliveryAt shippedAt deliveredAt trackingEvents").lean();
    const location = order.fulfillmentMethod === "delivery" && order.deliveryBoyId && order.status === "shipped"
      ? await DeliveryLocation.findOne({ orderId: id, deliveryBoyId: order.deliveryBoyId }).select("lat lng accuracy heading speed updatedAt history").lean()
      : null;
    const message = order.status === "delivered" ? "Order delivered." : location ? "Live courier location" : shipment?.trackingNumber ? "Courier tracking details available." : "Tracking updates will appear as the order moves through delivery.";
    return NextResponse.json({ ok: true, order, shipment, location, message });
  } catch {
    return NextResponse.json({ ok: false, error: "Tracking service is temporarily unavailable" }, { status: 503 });
  }
}
