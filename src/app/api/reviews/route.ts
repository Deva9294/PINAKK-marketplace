import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { readUserSession, phoneLookupValues } from "@/lib/user-auth";
import Review from "@/models/Review";
import Order from "@/models/Order";
import User from "@/models/User";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const productId = request.nextUrl.searchParams.get("productId") || "";
  if (!mongoose.isValidObjectId(productId)) return NextResponse.json({ ok: false, error: "Invalid product" }, { status: 400 });
  try {
    await connectToDatabase();
    const [summary, reviews] = await Promise.all([
      Review.aggregate([
        { $match: { productId: new mongoose.Types.ObjectId(productId), status: "published" } },
        { $group: { _id: null, count: { $sum: 1 }, average: { $avg: "$rating" } } }
      ]),
      Review.find({ productId, status: "published" }).sort({ createdAt: -1 }).limit(30)
        .select("customerName rating title comment verifiedPurchase createdAt").lean()
    ]);
    return NextResponse.json({ ok: true, count: summary[0]?.count || 0, average: summary[0]?.average || 0, reviews });
  } catch {
    return NextResponse.json({ ok: false, error: "Reviews are temporarily unavailable" }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const session = await readUserSession(request);
  if (!session || session.role !== "customer") return NextResponse.json({ ok: false, error: "Sign in with your customer account to review" }, { status: 401 });
  let body: any;
  try { body = await request.json(); } catch { return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 }); }
  const { productId, orderId, rating, title, comment } = body || {};
  if (!mongoose.isValidObjectId(productId) || !mongoose.isValidObjectId(orderId) ||
      !Number.isInteger(rating) || rating < 1 || rating > 5 ||
      (title !== undefined && (typeof title !== "string" || title.length > 100)) ||
      (comment !== undefined && (typeof comment !== "string" || comment.length > 1200)) ||
      (!String(title || "").trim() && !String(comment || "").trim())) {
    return NextResponse.json({ ok: false, error: "Enter a 1–5 star rating and a short review" }, { status: 400 });
  }
  try {
    await connectToDatabase();
    const user = await User.findById(session.id).select("name phone active").lean() as {name:string;phone:string;active:boolean}|null;
    const order = user ? await Order.findOne({
      _id: orderId, status: "delivered", "items.productId": productId,
      $or: [
        { customerUserId: session.id },
        { customerUserId: null, "customer.phone": { $in: phoneLookupValues(user.phone) } }
      ]
    }).select("_id items.productId status").lean() : null;
    if (!user?.active) return NextResponse.json({ ok: false, error: "Customer account unavailable" }, { status: 401 });
    if (!order) return NextResponse.json({ ok: false, error: "Only customers with a delivered order can review this product" }, { status: 403 });
    const already = await Review.findOne({ productId, orderId }).select("_id").lean();
    if (already) return NextResponse.json({ ok: false, error: "You have already reviewed this product for this order" }, { status: 409 });
    const review = await Review.create({
      productId, orderId, customerUserId: session.id, customerName: user.name,
      rating, title: String(title || "").trim(), comment: String(comment || "").trim(),
      verifiedPurchase: true, status: "published"
    });
    return NextResponse.json({ ok: true, review: { id: String(review._id), rating: review.rating } }, { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
      return NextResponse.json({ ok: false, error: "You have already reviewed this product for this order" }, { status: 409 });
    }
    console.error("POST /api/reviews failed:", error);
    return NextResponse.json({ ok: false, error: "Could not save your review" }, { status: 500 });
  }
}
