import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { connectToDatabase } from "@/lib/mongodb";
import { generateOtp, hashOtp, sendOtpEmail } from "@/lib/otp";
import Order from "@/models/Order";
export const runtime="nodejs";
export async function POST(request:NextRequest,context:{params:Promise<{id:string}>}){
 if(!(await isAdminRequest(request)))return NextResponse.json({ok:false,error:"Unauthorized"},{status:401});
 const {id}=await context.params;
 if(!mongoose.isValidObjectId(id))return NextResponse.json({ok:false,error:"Invalid order ID"},{status:400});
 try{
  await connectToDatabase();
  const order=await Order.findOne({_id:id,status:"ready"}).select("customer.email fulfillmentMethod").lean();
  if(!order)return NextResponse.json({ok:false,error:"Only ready orders can receive a handover OTP."},{status:409});
  if(!order.customer?.email)return NextResponse.json({ok:false,error:"Customer email is missing."},{status:409});
  const code=generateOtp();
  const update=await Order.updateOne({_id:id,status:"ready"},{$set:{deliveryOtpHash:hashOtp(code,"order:"+id),deliveryOtpExpiresAt:new Date(Date.now()+10*60*1000),deliveryOtpAttempts:0,deliveryOtpVerifiedAt:null}});
  if(!update.modifiedCount)return NextResponse.json({ok:false,error:"Order changed. Refresh and retry."},{status:409});
  await sendOtpEmail(order.customer.email,code,order.fulfillmentMethod==="pickup"?"pickup":"delivery");
  return NextResponse.json({ok:true,message:"New handover OTP sent to the customer's email. Previous OTP is invalid."});
 }catch(error){console.error("Handover OTP resend failed",error);return NextResponse.json({ok:false,error:error instanceof Error?error.message:"Could not resend OTP"},{status:503})}
}
