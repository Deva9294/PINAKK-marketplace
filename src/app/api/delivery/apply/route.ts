import {NextRequest,NextResponse} from "next/server";
import {connectToDatabase} from "@/lib/mongodb";
import {hashPassword,phoneLookupValues} from "@/lib/user-auth";
import User from "@/models/User";
import DeliveryApplication from "@/models/DeliveryApplication";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 let body:any;try{body=await request.json()}catch{return NextResponse.json({ok:false,error:"Invalid application"} ,{status:400})}
 const name=typeof body?.name==="string"?body.name.trim():"";
 const phone=typeof body?.phone==="string"?body.phone.replace(/[\s-]/g,""):"";
 const email=typeof body?.email==="string"?body.email.trim().toLowerCase():"";
 const password=typeof body?.password==="string"?body.password:"";
 const city=typeof body?.city==="string"?body.city.trim():"";
 const vehicleType=body?.vehicleType;
 const vehicleNumber=typeof body?.vehicleNumber==="string"?body.vehicleNumber.trim().toUpperCase():"";
 const emergencyContact=typeof body?.emergencyContact==="string"?body.emergencyContact.replace(/[\s-]/g,""):"";
 if(name.length<2||name.length>100||! /^(?:\+91)?[6-9]\d{9}$/.test(phone)||password.length<10||password.length>128||
 (email&&(email.length>254||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))||city.length<2||city.length>100||
 !["bicycle","motorcycle","scooter","car","other"].includes(vehicleType)||vehicleNumber.length<4||vehicleNumber.length>20||
 !/^(?:\+91)?[6-9]\d{9}$/.test(emergencyContact)){
  return NextResponse.json({ok:false,error:"Complete every required field with valid details. Password must be at least 10 characters."},{status:400});
 }
 if(!process.env.AUTH_SECRET||Buffer.byteLength(process.env.AUTH_SECRET)<32)return NextResponse.json({ok:false,error:"Account security is not configured. Please contact PINAKK."},{status:503});
 try{
  await connectToDatabase();
  const existing=await User.findOne({$or:[{phone:{$in:phoneLookupValues(phone)}},...(email?[{email}]:[])]}).select("_id").lean();
  if(existing)return NextResponse.json({ok:false,error:"This mobile number or email already has a PINAKK account. Please contact support."},{status:409});
  const pending=await DeliveryApplication.findOne({phone:{$in:phoneLookupValues(phone)},status:"pending"}).select("_id").lean();
  if(pending)return NextResponse.json({ok:false,error:"An application for this mobile number is already under review."},{status:409});
  const passwordHash=await hashPassword(password);
  const application=await DeliveryApplication.create({name,phone,email,passwordHash,city,vehicleType,vehicleNumber,emergencyContact});
  return NextResponse.json({ok:true,application:{id:String(application._id),status:application.status},message:"Application submitted. PINAKK will review your details before enabling delivery access."},{status:201});
 }catch(error){console.error("Delivery partner application failed:",error);return NextResponse.json({ok:false,error:"Could not submit your application. Please try again."},{status:503})}
}
