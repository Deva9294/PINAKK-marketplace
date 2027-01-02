import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { readUserSession } from "@/lib/user-auth";
import Seller from "@/models/Seller";
import Product from "@/models/Product";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };
const clean = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";

export async function PATCH(request: NextRequest, context: Context) {
  const session = await readUserSession(request);
  if (!session || session.role !== "customer") {
    return NextResponse.json({ ok: false, error: "Seller sign-in required" }, { status: 401 });
  }

  let input: Record<string, unknown>;
  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Invalid body");
    input = body as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid product details" }, { status: 400 });
  }

  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) return NextResponse.json({ ok: false, error: "Invalid product ID" }, { status: 400 });

  const name = clean(input.name, 160);
  const category = clean(input.category, 80);
  const description = clean(input.description, 5000);
  const image = clean(input.image, 2000);
  const brand = clean(input.brand, 100);
  const sku = clean(input.sku, 80).toUpperCase();
  const price = Number(input.price);
  const compareAtPrice = input.compareAtPrice === undefined || input.compareAtPrice === "" ? undefined : Number(input.compareAtPrice);

  if (name.length < 2 || !category || !description || !image ||
      !Number.isFinite(price) || price <= 0 ||
      (compareAtPrice !== undefined && (!Number.isFinite(compareAtPrice) || compareAtPrice < price))) {
    return NextResponse.json({ ok: false, error: "Enter a valid name, category, description, image and price" }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const seller = await Seller.findOne({ userId: session.id, status: "approved", active: true }).select("_id").lean();
    if (!seller) return NextResponse.json({ ok: false, error: "An approved seller account is required" }, { status: 403 });

    const existingProduct = await Product.findOne({ _id: id, sellerId: seller._id }).select("images").lean() as { images?: string[] } | null;
    if (!existingProduct) return NextResponse.json({ ok: false, error: "Product not found in your seller account" }, { status: 404 });
    const gallery = [...new Set([image, ...(Array.isArray(existingProduct.images) ? existingProduct.images : [])].filter((url): url is string => typeof url === "string" && url.trim().length > 0))].slice(0, 12);
    const update: Record<string, unknown> = { $set: {
      name, category, description, price, image, images: gallery, brand,
      compareAtPrice,
      sellerApprovalStatus: "pending_review",
      sellerReviewNote: "",
      active: false
    } };
    if (sku) (update.$set as Record<string, unknown>).sku = sku;
    else update.$unset = { sku: 1 };

    const product = await Product.findOneAndUpdate(
      { _id: id, sellerId: seller._id },
      update,
      { new: true, runValidators: true }
    ).select("_id name slug category price stock image brand sku sellerApprovalStatus sellerReviewNote active");

    if (!product) return NextResponse.json({ ok: false, error: "Product not found in your seller account" }, { status: 404 });
    return NextResponse.json({
      ok: true,
      message: "Product changes submitted. Admin approval is required before it is visible to customers.",
      product
    });
  } catch (error) {
    const duplicate = !!error && typeof error === "object" && "code" in error && (error as { code?: number }).code === 11000;
    if (duplicate) return NextResponse.json({ ok: false, error: "This SKU is already in use" }, { status: 409 });
    console.error("PATCH /api/seller/products/[id] failed:", error);
    return NextResponse.json({ ok: false, error: "Could not update product" }, { status: 503 });
  }
}
