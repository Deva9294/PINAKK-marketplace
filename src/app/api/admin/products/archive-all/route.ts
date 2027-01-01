import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { connectToDatabase } from "@/lib/mongodb";
import Product from "@/models/Product";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Safely removes the catalogue from public browsing without deleting records.
 * Orders, stock quantities, SKU history and stock-movement ledger are preserved.
 */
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

  if (body?.confirm !== "ARCHIVE_ALL_PINAKK_PRODUCTS") {
    return NextResponse.json({ ok: false, error: "Explicit archive confirmation is required" }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const result = await Product.updateMany(
      { active: true },
      { $set: { active: false } }
    );
    return NextResponse.json({
      ok: true,
      archived: result.modifiedCount,
      message: "All active products were hidden from the storefront. Product and order history was preserved."
    });
  } catch (error) {
    console.error("POST /api/admin/products/archive-all failed:", error);
    return NextResponse.json({ ok: false, error: "Could not archive products" }, { status: 500 });
  }
}
