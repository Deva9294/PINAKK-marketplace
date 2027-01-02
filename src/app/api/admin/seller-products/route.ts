import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { isAdminRequest } from "@/lib/admin-auth";
import Product from "@/models/Product";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ ok: false, error: "Admin sign-in required" }, { status: 401 });
  const params = request.nextUrl.searchParams;
  const status = params.get("status") || "pending_review";
  const allowed = ["pending_review", "approved", "rejected", "all"];
  if (!allowed.includes(status)) return NextResponse.json({ ok: false, error: "Invalid review status" }, { status: 400 });
  const page = Math.max(1, Math.min(10000, Number(params.get("page")) || 1));
  const limit = Math.max(1, Math.min(100, Number(params.get("limit")) || 25));
  try {
    await connectToDatabase();
    const filter: Record<string, unknown> = { sellerId: { $ne: null } };
    if (status !== "all") filter.sellerApprovalStatus = status;
    const [products, total] = await Promise.all([
      Product.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
        .populate("sellerId", "storeName slug supportEmail supportPhone status")
        .select("name slug category description price compareAtPrice image images stock gstRate hsnCode sellerId sellerApprovalStatus sellerReviewNote active createdAt").lean(),
      Product.countDocuments(filter)
    ]);
    return NextResponse.json({ ok: true, products, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    console.error("GET /api/admin/seller-products failed:", error);
    return NextResponse.json({ ok: false, error: "Seller product queue is temporarily unavailable" }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ ok: false, error: "Admin sign-in required" }, { status: 401 });
  let input: Record<string, unknown>;
  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Invalid body");
    input = body as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request body" }, { status: 400 });
  }
  const productId = typeof input.productId === "string" ? input.productId : "";
  const status = input.status;
  const note = typeof input.reviewNote === "string" ? input.reviewNote.trim().slice(0, 500) : "";
  if (!mongoose.isValidObjectId(productId) || !["approved", "rejected"].includes(String(status))) {
    return NextResponse.json({ ok: false, error: "Valid product ID and review decision are required" }, { status: 400 });
  }
  if (status === "rejected" && !note) return NextResponse.json({ ok: false, error: "Provide a reason when rejecting a product" }, { status: 400 });
  try {
    await connectToDatabase();
    const product = await Product.findOneAndUpdate(
      { _id: productId, sellerId: { $ne: null } },
      { $set: { sellerApprovalStatus: status, sellerReviewNote: note, active: status === "approved" } },
      { new: true, runValidators: true }
    ).select("name slug sellerApprovalStatus sellerReviewNote active stock");
    if (!product) return NextResponse.json({ ok: false, error: "Seller product not found" }, { status: 404 });
    return NextResponse.json({ ok: true, message: status === "approved" ? "Product approved and published" : "Product rejected", product });
  } catch (error) {
    console.error("PATCH /api/admin/seller-products failed:", error);
    return NextResponse.json({ ok: false, error: "Could not review seller product" }, { status: 503 });
  }
}
