import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { connectToDatabase } from "@/lib/mongodb";
import Product from "@/models/Product";
import Review from "@/models/Review";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Permanently clears product records and linked reviews while preserving order snapshots and stock audit history. */
export async function POST(request: NextRequest) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  let body: { confirm?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }

  if (body?.confirm !== "DELETE_ALL_PINAKK_PRODUCTS") {
    return NextResponse.json({ ok: false, error: "Explicit permanent-delete confirmation is required" }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const session = await Product.db.startSession();
    let deleted = 0;
    let reviewsDeleted = 0;
    try {
      await session.withTransaction(async () => {
        const productIds = await Product.find({}, { _id: 1 }).session(session).lean();
        const ids = productIds.map((product) => product._id);
        if (ids.length) {
          const productResult = await Product.deleteMany({ _id: { $in: ids } }, { session });
          const reviewResult = await Review.deleteMany({ productId: { $in: ids } }, { session });
          deleted = productResult.deletedCount || 0;
          reviewsDeleted = reviewResult.deletedCount || 0;
        }
      });
    } finally {
      await session.endSession();
    }
    return NextResponse.json({
      ok: true,
      deleted,
      reviewsDeleted,
      message: "Product records and linked reviews were permanently deleted. Existing order snapshots and stock movement audit history were preserved."
    });
  } catch (error) {
    console.error("POST /api/admin/products/archive-all failed:", error);
    return NextResponse.json({ ok: false, error: "Could not archive products" }, { status: 500 });
  }
}
