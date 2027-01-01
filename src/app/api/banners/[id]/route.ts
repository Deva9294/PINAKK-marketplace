import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { isAdminRequest } from "@/lib/admin-auth";
import { connectToDatabase } from "@/lib/mongodb";
import Banner, { type BannerDocument } from "@/models/Banner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function validPatch(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  const allowed = ["title", "subtitle", "eyebrow", "image", "mobileImage", "alt", "buttonLabel", "link", "active", "displayOrder"];
  if (Object.keys(v).length === 0 || Object.keys(v).some(key => !allowed.includes(key))) return false;

  const validImage = (item: unknown, optional = false) =>
    item === undefined || (typeof item === "string" && item.length <= 2000 && (optional && item === "" || isHttpUrl(item)));

  return (v.title === undefined || (typeof v.title === "string" && v.title.length <= 160)) &&
    (v.subtitle === undefined || (typeof v.subtitle === "string" && v.subtitle.length <= 500)) &&
    (v.eyebrow === undefined || (typeof v.eyebrow === "string" && v.eyebrow.length <= 100)) &&
    validImage(v.image) &&
    validImage(v.mobileImage, true) &&
    (v.alt === undefined || (typeof v.alt === "string" && v.alt.length <= 200)) &&
    (v.buttonLabel === undefined || (typeof v.buttonLabel === "string" && v.buttonLabel.length <= 60)) &&
    (v.link === undefined || (typeof v.link === "string" && v.link.length <= 500 && ((v.link.startsWith("/") && !v.link.startsWith("//")) || isHttpUrl(v.link)))) &&
    (v.active === undefined || typeof v.active === "boolean") &&
    (v.displayOrder === undefined || (typeof v.displayOrder === "number" && Number.isInteger(v.displayOrder) && v.displayOrder >= 0));
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) return NextResponse.json({ ok: false, error: "Invalid slide ID" }, { status: 400 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 }); }
  if (!validPatch(body)) return NextResponse.json({ ok: false, error: "Hero slide fields are invalid" }, { status: 400 });
  try {
    await connectToDatabase();
    const patch = body as Partial<BannerDocument>;
    const banner = await Banner.findByIdAndUpdate(id, { $set: patch }, { new: true, runValidators: true });
    if (!banner) return NextResponse.json({ ok: false, error: "Hero slide not found" }, { status: 404 });
    return NextResponse.json({ ok: true, banner });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not update hero slide" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) return NextResponse.json({ ok: false, error: "Invalid slide ID" }, { status: 400 });
  try {
    await connectToDatabase();
    const banner = await Banner.findByIdAndDelete(id);
    if (!banner) return NextResponse.json({ ok: false, error: "Hero slide not found" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not delete hero slide" }, { status: 500 });
  }
}
