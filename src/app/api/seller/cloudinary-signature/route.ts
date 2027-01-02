import { createHash, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { readUserSession } from "@/lib/user-auth";
import Seller from "@/models/Seller";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const session = await readUserSession(request);
  if (!session || session.role !== "customer") {
    return NextResponse.json({ ok: false, error: "Sign in with your seller account" }, { status: 401 });
  }
  await connectToDatabase();
  const seller = await Seller.findOne({ userId: session.id, status: "approved", active: true }).select("_id").lean();
  if (!seller) return NextResponse.json({ ok: false, error: "An approved seller account is required" }, { status: 403 });

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    return NextResponse.json({ ok: false, error: "Image storage is not configured. Contact the administrator." }, { status: 503 });
  }
  let body: { contentType?: unknown } = {};
  try { body = await request.json(); } catch {
    return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  }
  if (typeof body.contentType !== "string" || !["image/jpeg", "image/png", "image/webp", "image/avif"].includes(body.contentType)) {
    return NextResponse.json({ ok: false, error: "Choose a JPG, PNG, WebP or AVIF image." }, { status: 400 });
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = "pinakk/products";
  const publicId = "seller_" + randomUUID().replace(/-/g, "");
  const signature = createHash("sha1").update(`folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`).digest("hex");
  return NextResponse.json({ ok: true, cloudName, apiKey, timestamp, folder, publicId, signature });
}
