import { createHash, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    return NextResponse.json({ ok: false, error: "Cloudinary is not configured. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in Render." }, { status: 503 });
  }
  let body: { contentType?: unknown; purpose?: unknown } = {};
  try { body = await request.json(); } catch { return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 }); }
  if (typeof body.contentType !== "string" || !["image/jpeg","image/png","image/webp","image/avif"].includes(body.contentType)) {
    return NextResponse.json({ ok: false, error: "Choose a JPG, PNG, WebP or AVIF image." }, { status: 400 });
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const purpose = body.purpose === "product" ? "product" : "hero";
  const folder = purpose === "product" ? "pinakk/products" : "pinakk/hero";
  const publicId = purpose + "_" + randomUUID().replace(/-/g, "");
  const signature = createHash("sha1").update(`folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`).digest("hex");
  return NextResponse.json({ ok: true, cloudName, apiKey, timestamp, folder, publicId, signature });
}
