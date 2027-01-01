import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { createUserToken, USER_COOKIE, userCookieOptions } from "@/lib/user-auth";
import User from "@/models/User";

export const runtime = "nodejs";

function fail(request: NextRequest, reason: string) {
  const response = NextResponse.redirect(new URL("/customer?google=" + encodeURIComponent(reason), request.url));
  response.cookies.set("pinakk_google_oauth_state", "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
  return response;
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const savedState = request.cookies.get("pinakk_google_oauth_state")?.value;
  if (!code || !state || !savedState || state !== savedState) return fail(request, "state_error");

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || new URL("/api/account/google/callback", request.url).toString();
  if (!clientId || !clientSecret) return fail(request, "not_configured");

  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code, client_id: clientId, client_secret: clientSecret,
        redirect_uri: redirectUri, grant_type: "authorization_code",
      }),
      cache: "no-store",
    });
    if (!tokenResponse.ok) return fail(request, "token_error");
    const tokenData = await tokenResponse.json() as { access_token?: string };
    if (!tokenData.access_token) return fail(request, "token_error");

    const profileResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { authorization: "Bearer " + tokenData.access_token },
      cache: "no-store",
    });
    if (!profileResponse.ok) return fail(request, "profile_error");
    const profile = await profileResponse.json() as { email?: string; verified_email?: boolean };
    const email = typeof profile.email === "string" ? profile.email.trim().toLowerCase() : "";
    if (!email || profile.verified_email !== true) return fail(request, "email_unverified");

    await connectToDatabase();
    const user = await User.findOne({ email, active: true });
    // Google sign-in is linked to an existing PINAKK account by its verified email.
    // New customers must first register with mobile + email + password.
    if (!user) return fail(request, "account_required");

    const token = await createUserToken({ id: String(user._id), role: user.role });
    const response = NextResponse.redirect(new URL(user.role === "delivery" ? "/delivery" : "/customer", request.url));
    response.cookies.set(USER_COOKIE, token, userCookieOptions);
    response.cookies.set("pinakk_google_oauth_state", "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
    return response;
  } catch (error) {
    console.error("PINAKK Google sign-in failed", error);
    return fail(request, "server_error");
  }
}
