import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { readUserSession } from "@/lib/user-auth";
import Seller from "@/models/Seller";
import Product from "@/models/Product";
import Order from "@/models/Order";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await readUserSession(request);
    if (!session || session.role !== "customer") {
      return NextResponse.json({ ok: false, error: "Sign in with your seller account" }, { status: 401 });
    }
    await connectToDatabase();
    const seller = await Seller.findOne({ userId: session.id, status: "approved", active: true })
      .select("_id").lean();
    if (!seller) return NextResponse.json({ ok: false, error: "An approved seller account is required" }, { status: 403 });

    const page = Math.max(1, Math.min(10000, Number(request.nextUrl.searchParams.get("page")) || 1));
    const limit = Math.max(1, Math.min(50, Number(request.nextUrl.searchParams.get("limit")) || 20));
    const productIds = await Product.find({ sellerId: seller._id }).distinct("_id");
    if (!productIds.length) {
      return NextResponse.json({ ok: true, orders: [], pagination: { page, limit, total: 0, pages: 0 } });
    }

    const filter = { "items.productId": { $in: productIds } };
    const [orders, total] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
        .select("orderNumber customer fulfillmentMethod address items status statusHistory paymentStatus paymentMethod createdAt")
        .lean(),
      Order.countDocuments(filter)
    ]);

    // Never expose another seller's line items or full-order totals in this workspace.
    const scopedOrders = orders.map((order: any) => {
      const items = (order.items || []).filter((item: any) =>
        productIds.some((id: any) => String(id) === String(item.productId))
      );
      const sellerSubtotal = items.reduce((sum: number, item: any) =>
        sum + Number(item.unitPrice || 0) * Number(item.quantity || 0), 0);
      return {
        id: String(order._id),
        orderNumber: order.orderNumber,
        customer: order.customer,
        fulfillmentMethod: order.fulfillmentMethod,
        address: order.fulfillmentMethod === "delivery" ? order.address : undefined,
        items,
        sellerSubtotal: Math.round(sellerSubtotal * 100) / 100,
        status: order.status,
        statusHistory: order.statusHistory,
        paymentStatus: order.paymentStatus,
        paymentMethod: order.paymentMethod,
        createdAt: order.createdAt
      };
    });
    return NextResponse.json({
      ok: true,
      orders: scopedOrders,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    console.error("GET /api/seller/orders failed:", error);
    return NextResponse.json({ ok: false, error: "Seller orders are temporarily unavailable" }, { status: 503 });
  }
}
