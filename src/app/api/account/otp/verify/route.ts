import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { createUserToken, USER_COOKIE, userCookieOptions } from "@/lib/user-auth";
import { hashOtp } from "@/lib/otp";
import User from "@/models/User";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
 let body:any; try{body=await request.json()}catch{return NextResponse.json({ok:false,error:"Invalid request"},{status:400})}
 const email=typeof body?.email==="string"?body.email.trim().toLowerCase():"";
 const code=typeof body?.otp==="string"?body.otp.trim():"";
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!/^[0-9]{6}$/.test(code))return NextResponse.json({ok:false,error:"Enter your email and 6-digit OTP."},{status:400});
 try{
  await connectToDatabase();
  const user=await User.findOne({email,active:true}).select("+loginOtpHash");
  if(!user||!user.loginOtpHash||!user.loginOtpExpiresAt||user.loginOtpExpiresAt.getTime()<Date.now())return NextResponse.json({ok:false,error:"OTP expired or not requested. Please request a new OTP."},{status:400});
  if(user.loginOtpAttempts>=5){user.loginOtpHash="";user.loginOtpExpiresAt=null;await user.save();return NextResponse.json({ok:false,error:"Too many incorrect attempts. Request a new OTP."},{status:429})}
  if(hashOtp(code,"login:"+String(user._id))!==user.loginOtpHash){user.loginOtpAttempts+=1;await user.save();return NextResponse.json({ok:false,error:"Incorrect OTP."},{status:400})}
  user.loginOtpHash="";user.loginOtpExpiresAt=null;user.loginOtpAttempts=0;await user.save();
  const token=await createUserToken({id:String(user._id),role:user.role});
  const response=NextResponse.json({ok:true,user:{name:user.name,phone:user.phone,email:user.email,role:user.role}});
  response.cookies.set(USER_COOKIE,token,userCookieOptions);
  return response;
 }catch(error){console.error("Login OTP verify failed",error);return NextResponse.json({ok:false,error:"Could not verify OTP"},{status:503})}
}
