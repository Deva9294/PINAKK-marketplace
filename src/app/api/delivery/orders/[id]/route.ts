import { createHmac, timingSafeEqual } from "node:crypto";
import mongoose from "mongoose";
import {NextRequest,NextResponse} from "next/server";
import {connectToDatabase} from "@/lib/mongodb";
import {readUserSession} from "@/lib/user-auth";
import Order from "@/models/Order";
export const runtime="nodejs";
export async function PATCH(request:NextRequest,context:{params:Promise<{id:string}>}){
 const session=await readUserSession(request);
 if(!session||session.role!=="delivery")return NextResponse.json({ok:false,error:"Delivery account required"},{status:401});
 const {id}=await context.params;
 if(!mongoose.isValidObjectId(id))return NextResponse.json({ok:false,error:"Invalid order"},{status:400});
 let body:any;try{body=await request.json()}catch{return NextResponse.json({ok:false,error:"Invalid request"},{status:400})}
 if(!["shipped","delivered"].includes(body?.status))return NextResponse.json({ok:false,error:"Invalid delivery status"},{status:400});
 try{
  await connectToDatabase();
  const current=await Order.findOne({_id:id,deliveryBoyId:session.id}).select("status paymentMethod deliveryOtpHash deliveryOtpExpiresAt").lean();
  if(!current)return NextResponse.json({ok:false,error:"Delivery not assigned to this account"},{status:404});
  const allowed:Record<string,string[]>={ready:["shipped"],shipped:["delivered"]};
  if(!allowed[current.status]?.includes(body.status))return NextResponse.json({ok:false,error:"This delivery update is not allowed"},{status:409});

  const update:any={status:body.status};
  const filter:any={_id:id,deliveryBoyId:session.id,status:current.status};
  const unset:any={};
  if(body.status==="delivered"){
   const code=typeof body.deliveryOtp==="string"?body.deliveryOtp.trim():"";
   if(!/^\d{6}$/.test(code))return NextResponse.json({ok:false,error:"Enter the 6-digit customer handoff code"},{status:400});
   if(!current.deliveryOtpHash||!current.deliveryOtpExpiresAt)return NextResponse.json({ok:false,error:"Ask the customer to generate a delivery handoff code in their PINAKK account"},{status:409});
   if(new Date(current.deliveryOtpExpiresAt).getTime()<Date.now())return NextResponse.json({ok:false,error:"The handoff code has expired. Ask the customer to generate a new code."},{status:409});
   const secret=process.env.AUTH_SECRET;
   if(!secret||secret.length<32)return NextResponse.json({ok:false,error:"Secure delivery verification is not configured"},{status:503});
   const expected=createHmac("sha256",secret).update(id+":"+code).digest("hex");
   const expectedBuffer=Buffer.from(expected,"hex");
   const suppliedBuffer=Buffer.from(current.deliveryOtpHash,"hex");
   if(expectedBuffer.length!==suppliedBuffer.length||!timingSafeEqual(expectedBuffer,suppliedBuffer))return NextResponse.json({ok:false,error:"Incorrect handoff code. Confirm the code with the customer."},{status:400});
   if(current.paymentMethod==="cash-on-delivery"&&body.cashCollected!==true)return NextResponse.json({ok:false,error:"Confirm that the COD cash has been collected before completing delivery."},{status:400});
   update.deliveryOtpVerifiedAt=new Date();
   unset.deliveryOtpHash=1;
   unset.deliveryOtpExpiresAt=1;
   if(current.paymentMethod==="cash-on-delivery")update.paymentStatus="paid";
   filter.deliveryOtpHash=current.deliveryOtpHash;
  }
  const updated=await Order.findOneAndUpdate(filter,{$set:update,...(Object.keys(unset).length?{$unset:unset}:{})},{new:true,runValidators:true}).select("status").lean();
  if(!updated)return NextResponse.json({ok:false,error:"Delivery status or handoff code changed in another session. Refresh assigned orders."},{status:409});
  return NextResponse.json({ok:true,status:updated.status,verified:body.status==="delivered"});
 }catch(error){
  console.error("PATCH /api/delivery/orders/[id] failed:",error);
  return NextResponse.json({ok:false,error:"Could not update delivery"},{status:503});
 }
}
