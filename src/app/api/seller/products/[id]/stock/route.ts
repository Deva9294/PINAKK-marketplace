import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { readUserSession } from "@/lib/user-auth";
import Seller from "@/models/Seller";
import Product from "@/models/Product";
import StockMovement from "@/models/StockMovement";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: Context) {
  const sessionUser = await readUserSession(request);
  if (!sessionUser || sessionUser.role !== "customer") {
    return NextResponse.json({ ok: false, error: "Sign in with your seller account" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid body");
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request body" }, { status: 400 });
  }

  const nextStock = Number(body.stock);
  const note = typeof body.note === "string" ? body.note.trim().slice(0, 300) : "";
  if (!Number.isInteger(nextStock) || nextStock < 0 || nextStock > 10000000) {
    return NextResponse.json({ ok: false, error: "Stock must be a whole number between 0 and 10,000,000" }, { status: 400 });
  }

  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) {
    return NextResponse.json({ ok: false, error: "Invalid product ID" }, { status: 400 });
  }

  try {
    // Establish the Mongoose connection before opening a transaction session.
    await connectToDatabase();
    const dbSession = await mongoose.startSession();
    try {
    const seller = await Seller.findOne({ userId: sessionUser.id, status: "approved", active: true })
      .select("_id").lean();
    if (!seller) return NextResponse.json({ ok: false, error: "An approved seller account is required" }, { status: 403 });

    let responseProduct: { _id: unknown; name: string; stock: number } | null = null;
    await dbSession.withTransaction(async () => {
      const product = await Product.findOne({ _id: id, sellerId: seller._id }).session(dbSession);
      if (!product) throw new Error("PRODUCT_NOT_FOUND");
      const beforeStock = product.stock;
      const delta = nextStock - beforeStock;
      if (delta === 0) {
        responseProduct = { _id: product._id, name: product.name, stock: product.stock };
        return;
      }

      product.stock = nextStock;
      await product.save({ session: dbSession });
      await StockMovement.create([{
        productId: product._id,
        productName: product.name,
        type: delta > 0 ? "restock" : "adjustment",
        quantity: delta,
        beforeStock,
        afterStock: nextStock,
        reference: "seller-stock-update",
        note: note || (delta > 0 ? "Seller restocked inventory" : "Seller adjusted inventory")
      }], { session: dbSession });
      responseProduct = { _id: product._id, name: product.name, stock: nextStock };
    });

      return NextResponse.json({ ok: true, message: "Stock updated and inventory movement recorded", product: responseProduct });
    } finally {
      await dbSession.endSession();
    }
  } catch (error) {
    if (error instanceof Error && error.message === "PRODUCT_NOT_FOUND") {
      return NextResponse.json({ ok: false, error: "Product not found in your seller account" }, { status: 404 });
    }
    console.error("PATCH /api/seller/products/[id]/stock failed:", error);
    return NextResponse.json({ ok: false, error: "Could not update stock. Please retry." }, { status: 503 });
  }
}
