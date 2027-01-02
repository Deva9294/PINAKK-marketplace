import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { readUserSession } from "@/lib/user-auth";
import Product from "@/models/Product";
import Order from "@/models/Order";
import User from "@/models/User";
import Coupon from "@/models/Coupon";
import ShippingSettings from "@/models/ShippingSettings";
import InvoiceSettings from "@/models/InvoiceSettings";
import StockMovement from "@/models/StockMovement";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type RequestedItem = { productId: string; variantId?: string; quantity: number };

class CheckoutError extends Error {
  constructor(message: string, public status: number) {
    super(message);
    this.name = "CheckoutError";
  }
}

export async function POST(request: NextRequest) {
  let body: any;
  try { body = await request.json(); }
  catch { return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 }); }

  const customer = body?.customer;
  const method = body?.fulfillmentMethod;
  const items = body?.items as RequestedItem[] | undefined;

  if (!customer || typeof customer.name !== "string" ||
      customer.name.trim().length < 2 || customer.name.trim().length > 100) {
    return NextResponse.json({ ok: false, error: "Please enter your full name (2–100 characters)." }, { status: 400 });
  }
  if (typeof customer.phone !== "string") {
    return NextResponse.json({ ok: false, error: "Please enter a valid 10-digit Indian mobile number." }, { status: 400 });
  }
  // Accept common Indian formats: 9876543210, +91 9876543210,
  // 91-9876543210, or 09876543210; store a consistent 10-digit number.
  let phoneDigits = customer.phone.replace(/\D/g, "");
  if (phoneDigits.length === 12 && phoneDigits.startsWith("91")) phoneDigits = phoneDigits.slice(2);
  if (phoneDigits.length === 11 && phoneDigits.startsWith("0")) phoneDigits = phoneDigits.slice(1);
  if (!/^[6-9]\d{9}$/.test(phoneDigits)) {
    return NextResponse.json({ ok: false, error: "Enter a valid Indian mobile number: 10 digits, optionally with +91." }, { status: 400 });
  }
  if (typeof customer.email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email.trim()) || customer.email.trim().length > 254) {
    return NextResponse.json({ ok: false, error: "A valid email address is required for login and order handover OTPs." }, { status: 400 });
  }
  if (!["pickup", "delivery"].includes(method)) {
    return NextResponse.json({ ok: false, error: "Please select Store pickup or Home delivery." }, { status: 400 });
  }
  if (!Array.isArray(items) || items.length < 1 || items.length > 50) {
    return NextResponse.json({ ok: false, error: "Your cart is empty or has too many items. Please refresh your bag." }, { status: 400 });
  }

  if (method === "delivery") {
    const address = body.address;
    if (!address || typeof address.line1 !== "string" || address.line1.trim().length < 5 ||
        typeof address.city !== "string" || !address.city.trim() ||
        typeof address.state !== "string" || !address.state.trim() ||
        typeof address.postalCode !== "string" || !/^\d{6}$/.test(address.postalCode)) {
      return NextResponse.json({ ok: false, error: "Complete delivery address and 6-digit PIN code are required" }, { status: 400 });
    }
  }

  const quantities = new Map<string, { productId: string; variantId?: string; quantity: number }>();
  for (const item of items) {
    if (!item || typeof item.productId !== "string" || !mongoose.isValidObjectId(item.productId) ||
        (item.variantId !== undefined && (typeof item.variantId !== "string" || !mongoose.isValidObjectId(item.variantId))) ||
        !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20) {
      return NextResponse.json({ ok: false, error: "One or more cart items are invalid" }, { status: 400 });
    }
    const key = item.productId + ":" + (item.variantId || "base");
    const current = quantities.get(key);
    quantities.set(key, { productId: item.productId, ...(item.variantId ? { variantId: item.variantId } : {}), quantity: (current?.quantity || 0) + item.quantity });
  }
  if ([...quantities.values()].some(line => line.quantity > 20)) {
    return NextResponse.json({ ok: false, error: "Maximum 20 units per product option per order" }, { status: 400 });
  }

  let dbSession: mongoose.ClientSession | null = null;
  let createdOrder: any = null;
  try {
    await connectToDatabase();
    const auth = await readUserSession(request);
    const transactionSession = await mongoose.startSession();
    dbSession = transactionSession;

    await transactionSession.withTransaction(async () => {
      if (auth && auth.role !== "customer") {
        throw new CheckoutError("Customer account required to place an order", 403);
      }

      const account = auth
        ? await User.findById(auth.id).select("name phone email active").session(transactionSession).lean() as
          { name: string; phone: string; email?: string; active: boolean } | null
        : null;
      if (auth && (!account || !account.active)) {
        throw new CheckoutError("Your customer account is unavailable", 401);
      }

      const savedCustomer = account
        ? { name: account.name, phone: account.phone, email: account.email || customer.email.trim().toLowerCase() }
        : {
            name: customer.name.trim(),
            phone: phoneDigits,
            ...(customer.email ? { email: customer.email.trim() } : {})
          };

      const lines = [...quantities.values()];
      const ids = [...new Set(lines.map(line => line.productId))];
      const products = await Product.find({
        _id: { $in: ids },
        active: true,
        // Checkout must enforce the same seller-approval gate as the public catalogue.
        $or: [{ sellerId: null }, { sellerApprovalStatus: "approved" }]
      }).session(transactionSession).lean();
      if (products.length !== ids.length) {
        throw new CheckoutError("A product is no longer available. Refresh your cart.", 409);
      }

      // Reserve the exact base SKU or variant atomically and record stock movement in this transaction.
      for (const line of lines) {
        const product = products.find((entry: any) => String(entry._id) === line.productId);
        if (!product) throw new CheckoutError("A product is no longer available. Refresh your cart.", 409);
        let beforeStock = 0;
        let movementVariant: any = null;
        if (line.variantId) {
          const variant = (product.variants || []).find((entry: any) => String(entry._id) === line.variantId && entry.active !== false);
          if (!variant) throw new CheckoutError("Selected option is no longer available for " + product.name, 409);
          const before = await Product.findOneAndUpdate(
            { _id: line.productId, active: true, variants: { $elemMatch: { _id: line.variantId, active: true, stock: { $gte: line.quantity } } } },
            { $inc: { "variants.$[variant].stock": -line.quantity } },
            { arrayFilters: [{ "variant._id": line.variantId, "variant.active": true, "variant.stock": { $gte: line.quantity } }] },
            { new: false, projection: { name: 1, variants: 1 }, session: transactionSession } as any
          ).lean();
          const beforeVariant = (before as any)?.variants?.find((entry: any) => String(entry._id) === line.variantId);
          if (!beforeVariant) throw new CheckoutError("Insufficient stock for " + product.name + " option. Refresh your cart.", 409);
          beforeStock = Number(beforeVariant.stock || 0);
          movementVariant = variant;
        } else {
          if ((product.variants || []).some((entry: any) => entry.active !== false)) {
            throw new CheckoutError("Please choose an option for " + product.name + " before checkout.", 400);
          }
          const before = await Product.findOneAndUpdate(
            { _id: line.productId, active: true, stock: { $gte: line.quantity } },
            { $inc: { stock: -line.quantity } },
            { new: false, projection: { name: 1, stock: 1 }, session: transactionSession }
          ).lean();
          if (!before) throw new CheckoutError("Insufficient stock for " + product.name + ". Refresh your cart.", 409);
          beforeStock = Number(before.stock || 0);
        }
        await StockMovement.create([{
          productId: line.productId, ...(line.variantId ? { variantId: line.variantId, variantSku: movementVariant?.sku || "" } : {}),
          productName: product.name, type: "sale", quantity: -line.quantity,
          beforeStock, afterStock: beforeStock - line.quantity, reference: "checkout",
          note: line.variantId ? "Variant stock reserved for customer order" : "Stock reserved for customer order"
        }], { session: transactionSession });
      }

      const orderItems = lines.map(line => {
        const product: any = products.find((entry: any) => String(entry._id) === line.productId);
        const variant: any = line.variantId ? (product.variants || []).find((entry: any) => String(entry._id) === line.variantId) : null;
        return {
          productId: product._id,
          ...(variant ? { variantId: variant._id, variantSku: variant.sku || "", variantAttributes: variant.attributes || {} } : {}),
          name: product.name,
          image: (variant?.image || product.image || ""),
          unitPrice: typeof variant?.price === "number" ? variant.price : product.price,
          gstRate: product.gstRate,
          hsnCode: product.hsnCode || "",
          quantity: line.quantity
        };
      });
      const subtotal = orderItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

      let couponCode = "";
      let discount = 0;
      if (body.couponCode) {
        couponCode = typeof body.couponCode === "string" ? body.couponCode.trim().toUpperCase() : "";
        if (!/^[A-Z0-9_-]{3,32}$/.test(couponCode)) {
          throw new CheckoutError("Coupon code is invalid", 400);
        }
        const coupon = await Coupon.findOne({ code: couponCode, active: true }).session(transactionSession);
        const now = new Date();
        if (!coupon || (coupon.startsAt && coupon.startsAt > now) ||
            (coupon.expiresAt && coupon.expiresAt < now) ||
            (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) ||
            subtotal < coupon.minSubtotal) {
          throw new CheckoutError("Coupon is no longer valid for this order", 409);
        }
        const rawDiscount = coupon.discountType === "percentage"
          ? subtotal * coupon.discountValue / 100
          : coupon.discountValue;
        discount = Math.round(Math.min(
          subtotal,
          coupon.maxDiscount > 0 ? Math.min(rawDiscount, coupon.maxDiscount) : rawDiscount
        ) * 100) / 100;

        const claimed = await Coupon.findOneAndUpdate(
          {
            _id: coupon._id,
            active: true,
            $or: [{ usageLimit: 0 }, { $expr: { $lt: ["$usedCount", "$usageLimit"] } }]
          },
          { $inc: { usedCount: 1 } },
          { new: true, session: transactionSession }
        );
        if (!claimed) throw new CheckoutError("Coupon usage limit has been reached", 409);
      }

      let deliveryFee = 0;
      if (method === "delivery") {
        const settings = await ShippingSettings.findOne({ key: "default" }).session(transactionSession).lean();
        const postalCode = body.address.postalCode;
        const matchingZone = settings?.zones?.find((zone: any) => zone.pincodes.includes(postalCode));
        if (matchingZone && !matchingZone.active) {
          throw new CheckoutError("Home delivery is currently unavailable for this PIN code", 400);
        }
        if (!matchingZone && settings?.defaultEnabled === false) {
          throw new CheckoutError("We do not deliver to this PIN code yet. Please choose store pickup.", 400);
        }
        const fee = matchingZone ? matchingZone.fee : (settings?.defaultFee ?? 0);
        const freeAbove = matchingZone ? matchingZone.freeAbove : (settings?.defaultFreeAbove ?? 0);
        deliveryFee = freeAbove > 0 && subtotal - discount >= freeAbove ? 0 : fee;
      }

      const invoiceSettings = await InvoiceSettings.findOne({ key: "default" }).session(transactionSession).lean() ||
        { defaultGstRate: 0, pricesIncludeGst: true, invoicePrefix: "PIN" };
      let taxableValue = 0;
      let taxTotal = 0;
      for (const item of orderItems) {
        const gross = item.unitPrice * item.quantity;
        const net = Math.max(0, gross - (subtotal > 0 ? discount * gross / subtotal : 0));
        const rate = item.gstRate ?? Number(invoiceSettings.defaultGstRate || 0);
        const taxable = invoiceSettings.pricesIncludeGst ? net / (1 + rate / 100) : net;
        const tax = invoiceSettings.pricesIncludeGst ? net - taxable : taxable * rate / 100;
        taxableValue += taxable;
        taxTotal += tax;
      }
      taxableValue = Math.round(taxableValue * 100) / 100;
      taxTotal = Math.round(taxTotal * 100) / 100;
      const invoiceNumber = String(invoiceSettings.invoicePrefix || "PIN") + "-" +
        new Date().getFullYear() + "-" + Date.now().toString(36).toUpperCase();

      const [order] = await Order.create([{
        orderNumber: "PK" + Date.now().toString(36).toUpperCase() + randomBytes(3).toString("hex").toUpperCase(),
        invoiceNumber,
        taxableValue,
        taxTotal,
        pricesIncludeGst: invoiceSettings.pricesIncludeGst,
        ...(auth ? { customerUserId: auth.id } : {}),
        customer: savedCustomer,
        fulfillmentMethod: method,
        ...(method === "delivery" ? { address: {
          line1: body.address.line1.trim(),
          line2: typeof body.address.line2 === "string" ? body.address.line2.trim() : "",
          city: body.address.city.trim(),
          state: body.address.state.trim(),
          postalCode: body.address.postalCode,
          ...(Number.isFinite(body.address.lat) && Number.isFinite(body.address.lng) && body.address.lat >= -90 && body.address.lat <= 90 && body.address.lng >= -180 && body.address.lng <= 180 ? { lat: body.address.lat, lng: body.address.lng } : {})
        } } : {}),
        items: orderItems,
        subtotal,
        deliveryFee,
        couponCode,
        discount,
        total: Math.max(0, subtotal - discount) + deliveryFee +
          (invoiceSettings.pricesIncludeGst ? 0 : taxTotal),
        paymentMethod: "cash-on-delivery",
        statusHistory: [{status:"pending",note:"Order placed successfully",actorRole:"system",createdAt:new Date()}],
        customerNote: typeof body.customerNote === "string" ? body.customerNote.slice(0, 500) : ""
      }], { session: transactionSession });
      createdOrder = order;
    });

    if (!createdOrder) {
      return NextResponse.json({ ok: false, error: "Order could not be completed" }, { status: 503 });
    }
    return NextResponse.json({
      ok: true,
      order: {
        id: String(createdOrder._id),
        fulfillmentMethod: createdOrder.fulfillmentMethod,
        orderNumber: createdOrder.orderNumber,
        status: createdOrder.status,
        paymentStatus: createdOrder.paymentStatus,
        paymentMethod: createdOrder.paymentMethod,
        subtotal: createdOrder.subtotal,
        deliveryFee: createdOrder.deliveryFee,
        discount: createdOrder.discount,
        taxableValue: createdOrder.taxableValue,
        taxTotal: createdOrder.taxTotal,
        total: createdOrder.total,
        invoiceNumber: createdOrder.invoiceNumber,
        createdAt: createdOrder.createdAt
      }
    }, { status: 201 });
  } catch (error) {
    if (error instanceof CheckoutError) {
      return NextResponse.json({ ok: false, error: error.message }, { status: error.status });
    }
    console.error("POST /api/orders transaction failed:", error);
    return NextResponse.json({
      ok: false,
      error: "Order service is temporarily unavailable. Please retry; no order or stock change was committed."
    }, { status: 503 });
  } finally {
    if (dbSession) await dbSession.endSession();
  }
}
