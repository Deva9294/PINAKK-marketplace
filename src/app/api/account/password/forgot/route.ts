import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { generateOtp, hashOtp, sendOtpEmail } from "@/lib/otp";
import User from "@/models/User";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: NextRequest) {
  let body: any;
  try { body = await request.json(); } catch { return NextResponse.json({ ok:false, error:"Invalid request" }, { status:400 }); }
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return NextResponse.json({ ok:false, error:"Enter your registered email address." }, { status:400 });
  try {
    await connectToDatabase();
    const user = await User.findOne({ email, active:true }).select("+passwordResetOtpHash");
    // Keep the response identical whether or not an account exists.
    if (!user) return NextResponse.json({ ok:true, message:"If an active account exists for this email, a password reset code has been sent." });
    if (user.passwordResetRequestedAt && Date.now() - new Date(user.passwordResetRequestedAt).getTime() < 60_000) {
      return NextResponse.json({ ok:true, message:"If an active account exists for this email, a password reset code has been sent." });
    }
    const code = generateOtp();
    user.passwordResetOtpHash = hashOtp(code, "password-reset:" + String(user._id));
    user.passwordResetOtpExpiresAt = new Date(Date.now() + 10 * 60_000);
    user.passwordResetOtpAttempts = 0;
    user.passwordResetRequestedAt = new Date();
    await user.save();
    try { await sendOtpEmail(email, code, "password_reset"); }
    catch (error) {
      user.passwordResetOtpHash = ""; user.passwordResetOtpExpiresAt = null; await user.save();
      console.error("Password reset email failed:", error);
      return NextResponse.json({ ok:false, error:"Could not send reset email. Please check the registered email or try again later." }, { status:503 });
    }
    return NextResponse.json({ ok:true, message:"If an active account exists for this email, a password reset code has been sent. The code expires in 10 minutes." });
  } catch (error) {
    console.error("Password reset request failed:", error);
    return NextResponse.json({ ok:false, error:"Password reset is temporarily unavailable." }, { status:503 });
  }
}
