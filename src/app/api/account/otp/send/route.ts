import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { generateOtp, hashOtp, sendOtpEmail } from "@/lib/otp";
import User from "@/models/User";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  let body:any; try { body=await request.json(); } catch { return NextResponse.json({ok:false,error:"Invalid request"},{status:400}); }
  const email=typeof body?.email==="string"?body.email.trim().toLowerCase():"";
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254) return NextResponse.json({ok:false,error:"Enter your registered email address."},{status:400});
  try {
    await connectToDatabase();
    const user=await User.findOne({email,active:true}).select("_id email").exec();
    if(!user) return NextResponse.json({ok:true,message:"If an active account exists for this email, an OTP has been sent."});
    const code=generateOtp();
    user.loginOtpHash=hashOtp(code,"login:"+String(user._id));
    user.loginOtpExpiresAt=new Date(Date.now()+10*60*1000);
    user.loginOtpAttempts=0;
    await user.save();
    await sendOtpEmail(email,code,"login");
    return NextResponse.json({ok:true,message:"Login OTP sent to your registered email. It expires in 10 minutes."});
  } catch(error) { console.error("Login OTP send failed",error); return NextResponse.json({ok:false,error:error instanceof Error?error.message:"Could not send OTP"},{status:503}); }
}
