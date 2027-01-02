import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { readUserSession } from "@/lib/user-auth";
import User from "@/models/User";
import Seller from "@/models/Seller";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const clean = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

function makeSlug(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 120);
}

export async function GET(request: NextRequest) {
  const session = await readUserSession(request);
  if (!session || session.role !== "customer") {
    return NextResponse.json({ ok: false, error: "Customer sign-in required" }, { status: 401 });
  }
  try {
    await connectToDatabase();
    const seller = await Seller.findOne({ userId: session.id }).select(
      "storeName slug description supportEmail supportPhone status commissionRate approvedAt rejectionReason createdAt updatedAt"
    ).lean();
    return NextResponse.json({ ok: true, seller: seller || null });
  } catch {
    return NextResponse.json({ ok: false, error: "Seller profile is temporarily unavailable" }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const session = await readUserSession(request);
  if (!session || session.role !== "customer") {
    return NextResponse.json({ ok: false, error: "Customer sign-in required" }, { status: 401 });
  }
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ ok: false, error: "Invalid application" }, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  const storeName = clean(input.storeName, 120);
  const description = clean(input.description, 2000);
  const supportEmail = clean(input.supportEmail, 254).toLowerCase();
  const supportPhone = clean(input.supportPhone, 16);
  const requestedSlug = makeSlug(clean(input.slug, 140) || storeName);
  if (storeName.length < 2 || !requestedSlug) {
    return NextResponse.json({ ok: false, error: "Enter a valid store name" }, { status: 400 });
  }
  if (supportEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)) {
    return NextResponse.json({ ok: false, error: "Enter a valid support email" }, { status: 400 });
  }
  if (supportPhone && !/^(?:\+91)?[6-9]\d{9}$/.test(supportPhone.replace(/[\s-]/g, ""))) {
    return NextResponse.json({ ok: false, error: "Enter a valid Indian support mobile number" }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const user = await User.findOne({ _id: session.id, active: true }).select("_id").lean();
    if (!user) return NextResponse.json({ ok: false, error: "Account unavailable" }, { status: 404 });

    const existing = await Seller.findOne({ userId: session.id });
    if (existing && ["pending_review", "approved", "suspended"].includes(existing.status)) {
      return NextResponse.json({
        ok: false,
        error: existing.status === "pending_review"
          ? "Your seller application is already awaiting admin review"
          : existing.status === "approved"
            ? "Your seller account is already approved"
            : "Your seller account is suspended; contact support",
        seller: { status: existing.status }
      }, { status: 409 });
    }

    const slugOwner = await Seller.findOne({ slug: requestedSlug, userId: { $ne: session.id } }).select("_id").lean();
    if (slugOwner) return NextResponse.json({ ok: false, error: "This store URL is already taken" }, { status: 409 });

    const values = {
      storeName, slug: requestedSlug, description, supportEmail, supportPhone,
      status: "pending_review", active: false, rejectionReason: ""
    };
    const seller = existing
      ? await Seller.findOneAndUpdate({ _id: existing._id, userId: session.id }, { $set: values }, { new: true, runValidators: true })
      : await Seller.create({ userId: session.id, ...values });

    return NextResponse.json({
      ok: true,
      message: "Seller application submitted. Selling access starts only after admin approval.",
      seller: { storeName: seller.storeName, slug: seller.slug, status: seller.status }
    }, { status: existing ? 200 : 201 });
  } catch (error) {
    const dbError = error as { code?: number };
    if (dbError?.code === 11000) {
      return NextResponse.json({ ok: false, error: "Store name or URL is already in use" }, { status: 409 });
    }
    console.error("Seller application failed:", error);
    return NextResponse.json({ ok: false, error: "Could not submit seller application" }, { status: 503 });
  }
}
