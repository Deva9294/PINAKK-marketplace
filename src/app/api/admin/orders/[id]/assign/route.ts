import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { connectToDatabase } from "@/lib/mongodb";
import Order from "@/models/Order";
import User from "@/models/User";

export const runtime = "nodejs";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) {
    return NextResponse.json({ ok: false, error: "Invalid order ID" }, { status: 400 });
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  }

  const deliveryBoyId = typeof body?.deliveryBoyId === "string" ? body.deliveryBoyId : "";
  if (deliveryBoyId && !mongoose.isValidObjectId(deliveryBoyId)) return NextResponse.json({ ok: false, error: "Invalid delivery account" }, { status: 400 });

  try {
    await connectToDatabase();
    const order = await Order.findById(id).select("_id orderNumber fulfillmentMethod status deliveryBoyId").lean();
    if (!order) {
      return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
    }
    if (order.fulfillmentMethod !== "delivery" || order.status !== "ready") {
      return NextResponse.json(
        { ok: false, error: "Only a Ready delivery order can be assigned or reassigned. Shipped orders cannot be reassigned." },
        { status: 409 }
      );
    }

    let assignedId: mongoose.Types.ObjectId | null = null;
    if (deliveryBoyId) {
      const staff: any = await User.findOne({ _id: deliveryBoyId, role: "delivery", active: true }).select("_id").lean();
      if (!staff) return NextResponse.json({ ok: false, error: "Active delivery account not found" }, { status: 404 });
      assignedId = staff._id;
    }

    const updated = await Order.findOneAndUpdate(
      { _id: id, fulfillmentMethod: "delivery", status: "ready", deliveryBoyId: order.deliveryBoyId ?? null },
      {
        $set: { deliveryBoyId: assignedId },
        $push: { statusHistory: {
          status: "ready",
          note: assignedId ? "Admin assigned delivery partner" : "Admin removed delivery partner assignment",
          actorRole: "admin",
          actorId: "admin",
          createdAt: new Date()
        } }
      },
      { new: true, runValidators: true }
    ).select("orderNumber deliveryBoyId").lean();

    if (!updated) {
      return NextResponse.json({ ok: false, error: "Order assignment changed in another session. Refresh and try again." }, { status: 409 });
    }
    return NextResponse.json({ ok: true, orderNumber: updated.orderNumber, deliveryBoyId: updated.deliveryBoyId ? String(updated.deliveryBoyId) : null });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not assign delivery" }, { status: 503 });
  }
}
