import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Product from "@/models/Product";
import InvoiceSettings from "@/models/InvoiceSettings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type QuoteLine = { productId: string; variantId?: string; quantity: number };

export async function POST(request: NextRequest) {
  try {
    await connectToDatabase();
    const body = await request.json();
    if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 50) {
      return NextResponse.json({ ok: false, error: "Invalid cart" }, { status: 400 });
    }
    const quantities = new Map<string, QuoteLine>();
    for (const item of body.items as QuoteLine[]) {
      if (!item || typeof item.productId !== "string" || !mongoose.isValidObjectId(item.productId) ||
          (item.variantId !== undefined && (typeof item.variantId !== "string" || !mongoose.isValidObjectId(item.variantId))) ||
          !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20) {
        return NextResponse.json({ ok: false, error: "Invalid product option or quantity" }, { status: 400 });
      }
      const key = item.productId + ":" + (item.variantId || "base");
      const current = quantities.get(key);
      quantities.set(key, { productId: item.productId, ...(item.variantId ? { variantId: item.variantId } : {}), quantity: (current?.quantity || 0) + item.quantity });
    }
    const lines = [...quantities.values()];
    if (lines.some(line => line.quantity > 20)) return NextResponse.json({ ok: false, error: "Maximum 20 units per option" }, { status: 400 });

    const ids = [...new Set(lines.map(line => line.productId))];
    const products = await Product.find({
      _id: { $in: ids }, active: true,
      $or: [{ sellerId: null }, { sellerApprovalStatus: "approved" }]
    }).lean();
    if (products.length !== ids.length) return NextResponse.json({ ok: false, error: "A product is unavailable" }, { status: 409 });

    const quoteLines = lines.map(line => {
      const product: any = products.find((p: any) => String(p._id) === line.productId);
      if (!product) throw new Error("A product is unavailable");
      let variant: any = null;
      if (line.variantId) {
        variant = (product.variants || []).find((v: any) => String(v._id) === line.variantId && v.active !== false);
        if (!variant) throw new Error("Selected option is unavailable for " + product.name);
        if (line.quantity > Number(variant.stock || 0)) throw new Error("Insufficient stock for " + product.name + " option");
      } else {
        if ((product.variants || []).some((v: any) => v.active !== false)) throw new Error("Please select an option for " + product.name);
        if (line.quantity > Number(product.stock || 0)) throw new Error("Insufficient stock for " + product.name);
      }
      const unitPrice = typeof variant?.price === "number" ? variant.price : Number(product.price || 0);
      return { product, variant, quantity: line.quantity, unitPrice, gross: unitPrice * line.quantity };
    });

    const settings = await InvoiceSettings.findOne({ key: "default" }).lean() || { defaultGstRate: 0, pricesIncludeGst: true, stateCode: "23" };
    const subtotal = quoteLines.reduce((sum, line) => sum + line.gross, 0);
    const discount = Math.max(0, Math.min(subtotal, Number(body.discount) || 0));
    let taxTotal = 0;
    let taxableValue = 0;
    const breakdown = quoteLines.map(line => {
      const net = Math.max(0, line.gross - (subtotal > 0 ? discount * line.gross / subtotal : 0));
      const rate = Number(line.product.gstRate ?? settings.defaultGstRate ?? 0);
      const taxable = settings.pricesIncludeGst ? net / (1 + rate / 100) : net;
      const tax = settings.pricesIncludeGst ? net - taxable : taxable * rate / 100;
      taxableValue += taxable;
      taxTotal += tax;
      return {
        productId: String(line.product._id),
        ...(line.variant ? { variantId: String(line.variant._id), variantSku: line.variant.sku || "", variantAttributes: line.variant.attributes || {} } : {}),
        quantity: line.quantity, unitPrice: line.unitPrice, hsnCode: line.product.hsnCode || "", gstRate: rate,
        taxableValue: Math.round(taxable * 100) / 100, taxAmount: Math.round(tax * 100) / 100
      };
    });
    return NextResponse.json({
      ok: true, subtotal: Math.round(subtotal * 100) / 100,
      taxableValue: Math.round(taxableValue * 100) / 100, taxTotal: Math.round(taxTotal * 100) / 100,
      pricesIncludeGst: settings.pricesIncludeGst, breakdown
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not calculate GST";
    if (/unavailable|insufficient stock|select an option/i.test(message)) return NextResponse.json({ ok: false, error: message }, { status: 409 });
    console.error("GST quote failed:", error);
    return NextResponse.json({ ok: false, error: "Could not calculate GST" }, { status: 503 });
  }
}
