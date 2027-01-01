import { createHmac, randomInt } from "node:crypto";
import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { phoneLookupValues, readUserSession } from "@/lib/user-auth";
import Order from "@/models/Order";
import User from "@/models/User";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const session = await readUserSession(request);
  if (!session || session.role !== "customer") {
    return NextResponse.json({ ok: false, error: "Customer sign-in required" }, { status: 401 });
  }
  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) {
    return NextResponse.json({ ok: false, error: "Invalid order" }, { status: 400 });
  }
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    return NextResponse.json({ ok: false, error: "Secure delivery verification is not configured" }, { status: 503 });
  }

  try {
    await connectToDatabase();
    const user = await User.findById(session.id).select("phone").lean() as { phone?: string } | null;
    if (!user) return NextResponse.json({ ok: false, error: "Account not found" }, { status: 404 });

    const order = await Order.findOne({
      _id: id,
      fulfillmentMethod: "delivery",
      $or: [
        { customerUserId: session.id },
        { customerUserId: null, "customer.phone": { $in: phoneLookupValues(user.phone || "") } }
      ]
    }).select("_id status deliveryOtpIssuedAt").lean();

    if (!order) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
    if (order.status !== "shipped") return NextResponse.json({ ok: false, error: "A handoff code is available only while the order is out for delivery" }, { status: 409 });

    const now = new Date();
    const lastIssued = order.deliveryOtpIssuedAt ? new Date(order.deliveryOtpIssuedAt) : null;
    if (lastIssued && now.getTime() - lastIssued.getTime() < 30000) {
      return NextResponse.json({ ok: false, error: "Please wait 30 seconds before generating another code" }, { status: 429 });
    }

    const code = String(randomInt(100000, 1000000));
    const expiresAt = new Date(now.getTime() + 10 * 60 * 1000);
    const hash = createHmac("sha256", secret).update(id + ":" + code).digest("hex");
    const updated = await Order.findOneAndUpdate(
      { _id: id, status: "shipped", deliveryOtpIssuedAt: order.deliveryOtpIssuedAt ?? null },
      { $set: { deliveryOtpHash: hash, deliveryOtpExpiresAt: expiresAt, deliveryOtpIssuedAt: now } },
      { new: true }
    ).select("_id").lean();

    if (!updated) return NextResponse.json({ ok: false, error: "Order changed. Refresh and try again." }, { status: 409 });
    return NextResponse.json({ ok: true, code, expiresAt, instruction: "Show this one-time code to your delivery partner. PINAKK will never ask you to share it by phone." });
  } catch (error) {
    console.error("POST delivery handoff code failed:", error);
    return NextResponse.json({ ok: false, error: "Could not generate delivery code" }, { status: 503 });
  }
}
