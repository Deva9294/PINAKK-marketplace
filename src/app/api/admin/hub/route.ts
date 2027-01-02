import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { connectToDatabase } from "@/lib/mongodb";
import Hub from "@/models/Hub";
import ServiceZone from "@/models/ServiceZone";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const HUB_CODE = "REHTI-MP-HUB";

export async function GET(request: NextRequest) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  try {
    await connectToDatabase();
    const hub = await Hub.findOne({ code: HUB_CODE }).lean();
    const zones = hub ? await ServiceZone.find({ hubId: hub._id }).lean() : [];
    return NextResponse.json({ ok: true, hub, zones });
  } catch (error) {
    console.error("GET /api/admin/hub failed:", error);
    return NextResponse.json({ ok: false, error: "Could not load hub settings" }, { status: 503 });
  }
}

export async function PUT(request: NextRequest) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  try {
    const body = await request.json();
    const name = typeof body?.name === "string" ? body.name.trim().slice(0, 120) : "";
    const address = typeof body?.address === "string" ? body.address.trim().slice(0, 300) : "";
    const city = typeof body?.city === "string" ? body.city.trim().slice(0, 100) : "";
    const state = typeof body?.state === "string" ? body.state.trim().slice(0, 100) : "";
    const postalCode = typeof body?.postalCode === "string" ? body.postalCode.trim() : "";
    const lat = Number(body?.latitude), lng = Number(body?.longitude), radius = Number(body?.serviceRadiusKm);
    const hasCoordinates = Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 && !(lat === 0 && lng === 0);
    if (!name || !address || !city || !state || !/^\d{6}$/.test(postalCode) || !hasCoordinates ||
        !Number.isFinite(radius) || radius < 1 || radius > 500) {
      return NextResponse.json({ ok: false, error: "Enter hub details, a valid 6-digit PIN code, GPS coordinates and a radius between 1 and 500 km." }, { status: 400 });
    }
    if (body?.activateLocal === true && body?.confirmLocation !== true) {
      return NextResponse.json({ ok: false, error: "Confirm that the map pin is the correct hub location before enabling local delivery." }, { status: 400 });
    }
    await connectToDatabase();
    const hub = await Hub.findOneAndUpdate({ code: HUB_CODE }, {
      $set: {
        name, address, city, state, postalCode,
        location: { type: "Point", coordinates: [lng, lat] },
        serviceRadiusKm: radius,
        active: body.activateLocal === true,
        locationVerifiedAt: body.confirmLocation === true ? new Date() : null,
      },
      $setOnInsert: { code: HUB_CODE },
    }, { new: true, upsert: true, runValidators: true });
    await ServiceZone.findOneAndUpdate({ hubId: hub._id, type: "local-express" }, {
      $set: { name: name + " local delivery", radiusKm: radius, pincodes: [postalCode], active: body.activateLocal === true, notes: "Distance measured from the admin-verified hub GPS pin." },
      $setOnInsert: { hubId: hub._id, type: "local-express" },
    }, { new: true, upsert: true, runValidators: true });
    await ServiceZone.findOneAndUpdate({ hubId: hub._id, type: "pan-india-courier" }, {
      $set: { name: "Pan-India courier", radiusKm: null, active: body.activateCourier === true, pincodes: [], notes: "Nationwide courier service; carrier and PIN-code coverage must be configured separately." },
      $setOnInsert: { hubId: hub._id, type: "pan-india-courier" },
    }, { new: true, upsert: true, runValidators: true });
    const zones = await ServiceZone.find({ hubId: hub._id }).lean();
    return NextResponse.json({ ok: true, hub, zones });
  } catch (error) {
    console.error("PUT /api/admin/hub failed:", error);
    return NextResponse.json({ ok: false, error: "Could not save hub settings" }, { status: 503 });
  }
}
