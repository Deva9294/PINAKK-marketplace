import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import { readUserSession } from "@/lib/user-auth";
import Seller from "@/models/Seller";
import Product from "@/models/Product";
import Order from "@/models/Order";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const transitions: Record<string, string> = {
  pending: "accepted",
  accepted: "processing",
  processing: "ready",
};

export async function PATCH(request: NextRequest) {
  try {
    const session = await readUserSession(request);
    if (!session || session.role !== "customer") {
      return NextResponse.json({ ok: false, error: "Sign in with your seller account" }, { status: 401 });
    }
    let body: any;
    try { body = await request.json(); }
    catch { return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 }); }

    const orderId = typeof body?.orderId === "string" ? body.orderId : "";
    const productId = typeof body?.productId === "string" ? body.productId : "";
    if (!mongoose.isValidObjectId(orderId) || !mongoose.isValidObjectId(productId)) {
      return NextResponse.json({ ok: false, error: "Valid order and product IDs are required" }, { status: 400 });
    }

    await connectToDatabase();
    const seller = await Seller.findOne({ userId: session.id, status: "approved", active: true }).select("_id").lean();
    if (!seller) return NextResponse.json({ ok: false, error: "An approved seller account is required" }, { status: 403 });

    const product = await Product.findOne({ _id: productId, sellerId: seller._id }).select("_id").lean();
    if (!product) return NextResponse.json({ ok: false, error: "This product does not belong to your seller account" }, { status: 403 });

    const order = await Order.findOne({ _id: orderId, "items.productId": product._id })
      .select("_id items.productId items.sellerFulfillmentStatus").lean() as any;
    if (!order) return NextResponse.json({ ok: false, error: "Order item not found" }, { status: 404 });

    const item = order.items.find((entry: any) => String(entry.productId) === productId);
    const current = item?.sellerFulfillmentStatus || "pending";
    const next = transitions[current];
    if (!next) return NextResponse.json({ ok: false, error: "This item has no further seller action" }, { status: 409 });

    const currentItemState = current === "pending"
      ? { $or: [{ sellerFulfillmentStatus: "pending" }, { sellerFulfillmentStatus: { $exists: false } }] }
      : { sellerFulfillmentStatus: current };
    const updated = await Order.findOneAndUpdate(
      { _id: orderId, items: { $elemMatch: { productId: product._id, ...currentItemState } } },
      {
        $set: { "items.$[owned].sellerFulfillmentStatus": next },
        $push: { "items.$[owned].sellerStatusHistory": { status: next, note: "Seller updated item fulfilment", createdAt: new Date() } }
      },
      { new: true, arrayFilters: [{ "owned.productId": product._id, ...(current === "pending" ? { $or: [{ "owned.sellerFulfillmentStatus": "pending" }, { "owned.sellerFulfillmentStatus": { $exists: false } }] } : { "owned.sellerFulfillmentStatus": current }) }] }
    ).select("_id items.productId items.sellerFulfillmentStatus items.sellerStatusHistory").lean() as any;

    if (!updated) {
      return NextResponse.json({ ok: false, error: "Order item changed. Refresh and try again." }, { status: 409 });
    }
    const changed = updated.items.find((entry: any) => String(entry.productId) === productId);
    return NextResponse.json({
      ok: true,
      item: { productId, sellerFulfillmentStatus: changed.sellerFulfillmentStatus, sellerStatusHistory: changed.sellerStatusHistory }
    });
  } catch (error) {
    console.error("PATCH /api/seller/orders failed:", error);
    return NextResponse.json({ ok: false, error: "Could not update seller order item" }, { status: 503 });
  }
}
