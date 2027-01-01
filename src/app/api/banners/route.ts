import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { connectToDatabase } from "@/lib/mongodb";
import Banner, { type BannerDocument } from "@/models/Banner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function validBanner(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  return typeof v.image === "string" && /^https?:\/\//i.test(v.image) && v.image.length <= 2000 &&
    (v.mobileImage === undefined || (typeof v.mobileImage === "string" && v.mobileImage.length <= 2000 && (!v.mobileImage || /^https?:\/\//i.test(v.mobileImage)))) &&
    (v.title === undefined || (typeof v.title === "string" && v.title.length <= 160)) &&
    (v.subtitle === undefined || (typeof v.subtitle === "string" && v.subtitle.length <= 500)) &&
    (v.eyebrow === undefined || (typeof v.eyebrow === "string" && v.eyebrow.length <= 100)) &&
    (v.alt === undefined || (typeof v.alt === "string" && v.alt.length <= 200)) &&
    (v.buttonLabel === undefined || (typeof v.buttonLabel === "string" && v.buttonLabel.length <= 60)) &&
    (v.link === undefined || (typeof v.link === "string" && v.link.length <= 500 && (v.link.startsWith("/") || /^https?:\/\//i.test(v.link)))) &&
    (v.active === undefined || typeof v.active === "boolean") &&
    (v.displayOrder === undefined || (typeof v.displayOrder === "number" && Number.isInteger(v.displayOrder) && v.displayOrder >= 0));
}

export async function GET(request: NextRequest) {
  try {
    await connectToDatabase();
    const all = request.nextUrl.searchParams.get("all") === "1" && await isAdminRequest(request);
    const banners = await Banner.find(all ? {} : { active: true }).sort({ displayOrder: 1, createdAt: 1 }).lean();
    return NextResponse.json({ ok: true, banners });
  } catch (error) {
    console.error("GET /api/banners failed:", error);
    return NextResponse.json({ ok: false, banners: [], error: "Could not load banners" }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 }); }
  if (!validBanner(body)) return NextResponse.json({ ok: false, error: "Banner image URL or fields are invalid" }, { status: 400 });
  try {
    await connectToDatabase();
    const banner = await Banner.create(body as BannerDocument);
    return NextResponse.json({ ok: true, banner }, { status: 201 });
  } catch (error) {
    console.error("POST /api/banners failed:", error);
    return NextResponse.json({ ok: false, error: "Could not create banner" }, { status: 500 });
  }
}
