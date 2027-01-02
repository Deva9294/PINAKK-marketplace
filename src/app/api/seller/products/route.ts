import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { readUserSession } from "@/lib/user-auth";
import Seller from "@/models/Seller";
import Product from "@/models/Product";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
function slugify(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 150);
}
async function getApprovedSeller(request: NextRequest) {
  const session = await readUserSession(request);
  if (!session || session.role !== "customer") return { error: "Sign in with your seller account", status: 401 as const };
  await connectToDatabase();
  const seller = await Seller.findOne({ userId: session.id, status: "approved", active: true }).select("_id storeName slug commissionRate").lean();
  if (!seller) return { error: "An approved seller account is required", status: 403 as const };
  return { seller };
}

export async function GET(request: NextRequest) {
  try {
    const access = await getApprovedSeller(request);
    if ("error" in access) return NextResponse.json({ ok: false, error: access.error }, { status: access.status });
    await connectToDatabase();
    const page = Math.max(1, Math.min(10000, Number(request.nextUrl.searchParams.get("page")) || 1));
    const limit = Math.max(1, Math.min(50, Number(request.nextUrl.searchParams.get("limit")) || 20));
    const [products, total] = await Promise.all([
      Product.find({ sellerId: access.seller._id }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
        .select("name slug category description brand sku price compareAtPrice image images stock active sellerApprovalStatus sellerReviewNote createdAt updatedAt").lean(),
      Product.countDocuments({ sellerId: access.seller._id })
    ]);
    return NextResponse.json({ ok: true, products, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    console.error("GET /api/seller/products failed:", error);
    return NextResponse.json({ ok: false, error: "Seller products are temporarily unavailable" }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ ok: false, error: "Invalid product details" }, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  const name = text(input.name, 160);
  const category = text(input.category, 80);
  const description = text(input.description, 5000);
  const image = text(input.image, 2000);
  const images = Array.isArray(input.images) ? input.images.filter((v): v is string => typeof v === "string").slice(0, 12).map(v => v.trim().slice(0, 2000)) : [];
  const price = Number(input.price);
  const stock = Number(input.stock);
  const compareAtPrice = input.compareAtPrice === undefined || input.compareAtPrice === "" ? undefined : Number(input.compareAtPrice);
  const gstRate = input.gstRate === undefined || input.gstRate === "" ? undefined : Number(input.gstRate);
  const requestedSlug = slugify(text(input.slug, 180) || name);
  const tags = Array.isArray(input.tags) ? input.tags.filter((v): v is string => typeof v === "string").slice(0, 30).map(v => v.trim().slice(0, 60)) : [];
  const specifications = input.specifications && typeof input.specifications === "object" && !Array.isArray(input.specifications)
    ? Object.fromEntries(Object.entries(input.specifications as Record<string, unknown>).slice(0, 40).filter(([, v]) => typeof v === "string").map(([k, v]) => [k.slice(0, 60), String(v).slice(0, 250)]))
    : {};
  if (name.length < 2 || !requestedSlug || !category || !description || !Number.isFinite(price) || price <= 0 ||
      !Number.isInteger(stock) || stock < 0 || stock > 10000000 || !(image || images.length) ||
      (compareAtPrice !== undefined && (!Number.isFinite(compareAtPrice) || compareAtPrice < price)) ||
      (gstRate !== undefined && (!Number.isFinite(gstRate) || gstRate < 0 || gstRate > 100))) {
    return NextResponse.json({ ok: false, error: "Enter a product name, category, description, image, valid price and stock" }, { status: 400 });
  }
  try {
    const access = await getApprovedSeller(request);
    if ("error" in access) return NextResponse.json({ ok: false, error: access.error }, { status: access.status });
    await connectToDatabase();
    const slug = access.seller.slug + "-" + requestedSlug;
    const existing = await Product.findOne({ slug }).select("_id").lean();
    if (existing) return NextResponse.json({ ok: false, error: "A product with this store URL already exists" }, { status: 409 });
    const product = await Product.create({
      name, slug, category, description, price, stock, image: image || images[0], images,
      compareAtPrice, gstRate, hsnCode: text(input.hsnCode, 8), brand: text(input.brand, 100),
      subcategory: text(input.subcategory, 100), sku: text(input.sku, 80) || undefined, tags, specifications,
      weight: Number.isFinite(Number(input.weight)) && Number(input.weight) >= 0 ? Number(input.weight) : undefined,
      sellerId: access.seller._id, sellerApprovalStatus: "pending_review", sellerReviewNote: "",
      active: false
    });
    return NextResponse.json({
      ok: true,
      message: "Product submitted for admin review. It will appear in the store after approval.",
      product: { _id: product._id, name: product.name, slug: product.slug, stock: product.stock, sellerApprovalStatus: product.sellerApprovalStatus, active: product.active }
    }, { status: 201 });
  } catch (error) {
    const duplicate = !!error && typeof error === "object" && "code" in error && (error as { code?: number }).code === 11000;
    if (duplicate) return NextResponse.json({ ok: false, error: "Product SKU or URL is already in use" }, { status: 409 });
    console.error("POST /api/seller/products failed:", error);
    return NextResponse.json({ ok: false, error: "Could not submit product for review" }, { status: 503 });
  }
}
