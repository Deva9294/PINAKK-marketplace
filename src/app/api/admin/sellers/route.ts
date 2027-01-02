import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import { isAdminRequest } from "@/lib/admin-auth";
import Seller from "@/models/Seller";
import Product from "@/models/Product";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ ok: false, error: "Admin sign-in required" }, { status: 401 });
  }
  const url = new URL(request.url);
  const status = url.searchParams.get("status");
  const allowed = ["draft", "pending_review", "approved", "rejected", "suspended"];
  const filter = status && allowed.includes(status) ? { status } : {};
  const page = Math.max(1, Math.min(10000, Number(url.searchParams.get("page")) || 1));
  const limit = Math.max(1, Math.min(100, Number(url.searchParams.get("limit")) || 25));
  try {
    await connectToDatabase();
    const [sellers, total] = await Promise.all([
      Seller.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
        .select("userId storeName slug supportEmail supportPhone status commissionRate approvedAt rejectionReason createdAt")
        .lean(),
      Seller.countDocuments(filter)
    ]);
    return NextResponse.json({ ok: true, sellers, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch {
    return NextResponse.json({ ok: false, error: "Seller applications are temporarily unavailable" }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ ok: false, error: "Admin sign-in required" }, { status: 401 });
  }
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  const sellerId = typeof input.sellerId === "string" ? input.sellerId : "";
  const status = input.status;
  if (!mongoose.isValidObjectId(sellerId) || !["approved", "rejected", "suspended"].includes(String(status))) {
    return NextResponse.json({ ok: false, error: "Valid seller ID and review status are required" }, { status: 400 });
  }
  const commissionRate = input.commissionRate === undefined ? undefined : Number(input.commissionRate);
  if (commissionRate !== undefined && (!Number.isFinite(commissionRate) || commissionRate < 0 || commissionRate > 100)) {
    return NextResponse.json({ ok: false, error: "Commission must be between 0 and 100 percent" }, { status: 400 });
  }
  const rejectionReason = typeof input.rejectionReason === "string" ? input.rejectionReason.trim().slice(0, 500) : "";
  if (status === "rejected" && !rejectionReason) {
    return NextResponse.json({ ok: false, error: "Provide a reason when rejecting an application" }, { status: 400 });
  }
  try {
    await connectToDatabase();
    const update: Record<string, unknown> = {
      status,
      active: status === "approved",
      rejectionReason: status === "rejected" ? rejectionReason : "",
      approvedAt: status === "approved" ? new Date() : null
    };
    if (commissionRate !== undefined) update.commissionRate = commissionRate;
    const seller = await Seller.findByIdAndUpdate(sellerId, { $set: update }, { new: true, runValidators: true })
      .select("userId storeName slug status active commissionRate approvedAt rejectionReason");
    if (!seller) return NextResponse.json({ ok: false, error: "Seller application not found" }, { status: 404 });

    // A suspended seller must not keep marketplace listings visible.
    // Re-approval republishes only products that already passed product review.
    await Product.updateMany(
      { sellerId: seller._id, sellerApprovalStatus: "approved" },
      { $set: { active: status === "approved" } }
    );

    return NextResponse.json({ ok: true, seller });
  } catch (error) {
    console.error("Seller review failed:", error);
    return NextResponse.json({ ok: false, error: "Could not update seller application" }, { status: 503 });
  }
}
