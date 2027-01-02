import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { hashOtp } from "@/lib/otp";
import { hashPassword } from "@/lib/user-auth";
import User from "@/models/User";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: NextRequest) {
  let body: any;
  try { body = await request.json(); } catch { return NextResponse.json({ ok:false, error:"Invalid request" }, { status:400 }); }
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const code = typeof body?.otp === "string" ? body.otp.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^[0-9]{6}$/.test(code) || password.length < 10 || password.length > 128) {
    return NextResponse.json({ ok:false, error:"Enter your registered email, 6-digit code and a password of at least 10 characters." }, { status:400 });
  }
  try {
    await connectToDatabase();
    const user = await User.findOne({ email, active:true }).select("+passwordResetOtpHash");
    if (!user || !user.passwordResetOtpHash || !user.passwordResetOtpExpiresAt || user.passwordResetOtpExpiresAt.getTime() < Date.now()) {
      return NextResponse.json({ ok:false, error:"Reset code expired or not requested. Request a new code." }, { status:400 });
    }
    if (user.passwordResetOtpAttempts >= 5) {
      user.passwordResetOtpHash = ""; user.passwordResetOtpExpiresAt = null; await user.save();
      return NextResponse.json({ ok:false, error:"Too many incorrect attempts. Request a new reset code." }, { status:429 });
    }
    if (hashOtp(code, "password-reset:" + String(user._id)) !== user.passwordResetOtpHash) {
      user.passwordResetOtpAttempts += 1; await user.save();
      return NextResponse.json({ ok:false, error:"Incorrect reset code." }, { status:400 });
    }
    user.passwordHash = await hashPassword(password);
    user.passwordResetOtpHash = ""; user.passwordResetOtpExpiresAt = null; user.passwordResetOtpAttempts = 0; user.passwordResetRequestedAt = null;
    await user.save();
    return NextResponse.json({ ok:true, message:"Password updated successfully. Please sign in with your new password." });
  } catch (error) {
    console.error("Password reset failed:", error);
    return NextResponse.json({ ok:false, error:"Could not reset password. Please try again." }, { status:503 });
  }
}
