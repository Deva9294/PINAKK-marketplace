import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { connectToDatabase } from "@/lib/mongodb";
import Product from "@/models/Product";
import StockMovement from "@/models/StockMovement";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const LOW_STOCK_THRESHOLD = 5;

export async function GET(request: NextRequest) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  try {
    await connectToDatabase();
    const [lowStock, outOfStock, movements, purchased, sold, purchaseValue] = await Promise.all([
      Product.find({ active: true, stock: { $gt: 0, $lte: LOW_STOCK_THRESHOLD } }).sort({ stock: 1, name: 1 }).limit(500).lean(),
      Product.find({ active: true, stock: 0 }).sort({ name: 1 }).limit(500).lean(),
      StockMovement.find().sort({ createdAt: -1 }).limit(250).lean(),
      StockMovement.aggregate([{ $match: { type: "restock" } }, { $group: { _id: null, quantity: { $sum: "$quantity" } } }]),
      StockMovement.aggregate([{ $match: { type: "sale" } }, { $group: { _id: null, quantity: { $sum: { $abs: "$quantity" } } } }]),
      StockMovement.aggregate([{ $match: { type: "restock" } }, { $group: { _id: null, amount: { $sum: "$totalCost" } } }]),
    ]);
    const stock = await Product.aggregate([{ $match: { active: true } }, { $group: { _id: null, units: { $sum: "$stock" }, products: { $sum: 1 } } }]);
    return NextResponse.json({
      ok: true, threshold: LOW_STOCK_THRESHOLD, lowStock, outOfStock, movements,
      summary: {
        products: stock[0]?.products || 0,
        currentUnits: stock[0]?.units || 0,
        purchasedUnits: purchased[0]?.quantity || 0,
        soldUnits: sold[0]?.quantity || 0,
        purchaseValue: purchaseValue[0]?.amount || 0,
      }
    });
  } catch (error) {
    console.error("GET /api/admin/inventory failed:", error);
    return NextResponse.json({ ok: false, error: "Could not load inventory" }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid body");
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }
  const { productId, quantity, unitCost } = body;
  const supplier = typeof body.supplier === "string" ? body.supplier.trim() : "";
  const invoiceNumber = typeof body.invoiceNumber === "string" ? body.invoiceNumber.trim() : "";
  const note = typeof body.note === "string" ? body.note.trim() : "";
  if (typeof productId !== "string" || !mongoose.isValidObjectId(productId) ||
      typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > 100000 ||
      typeof unitCost !== "number" || !Number.isFinite(unitCost) || unitCost < 0 || unitCost > 100000000 ||
      supplier.length > 160 || invoiceNumber.length > 100 || note.length > 300) {
    return NextResponse.json({ ok: false, error: "Purchase details are invalid" }, { status: 400 });
  }
  const session = await mongoose.startSession();
  try {
    await connectToDatabase();
    let result: any = null;
    await session.withTransaction(async () => {
      const before = await Product.findOneAndUpdate(
        { _id: productId },
        { $inc: { stock: quantity } },
        { new: false, projection: { name: 1, stock: 1 }, session }
      ).lean() as any;
      if (!before) throw new Error("Product not found");
      const afterStock = before.stock + quantity;
      const [movement] = await StockMovement.create([{
        productId, productName: before.name, type: "restock", quantity,
        beforeStock: before.stock, afterStock,
        reference: invoiceNumber || "admin-purchase",
        supplier, invoiceNumber, unitCost, totalCost: unitCost * quantity,
        note: note || "Stock received and recorded by admin"
      }], { session });
      result = { productName: before.name, beforeStock: before.stock, afterStock, movementId: movement._id };
    });
    return NextResponse.json({ ok: true, message: "Purchase recorded and stock updated", ...result });
  } catch (error) {
    console.error("POST /api/admin/inventory failed:", error);
    return NextResponse.json({ ok: false, error: error instanceof Error && error.message === "Product not found" ? "Product not found" : "Could not record purchase" }, { status: error instanceof Error && error.message === "Product not found" ? 404 : 500 });
  } finally {
    await session.endSession();
  }
}
