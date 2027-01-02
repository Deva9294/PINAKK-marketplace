import mongoose from "mongoose";
import {NextRequest,NextResponse} from "next/server";
import {connectToDatabase} from "@/lib/mongodb";
import {readUserSession} from "@/lib/user-auth";
import Order from "@/models/Order";
import Shipment from "@/models/Shipment";
import { hashOtp } from "@/lib/otp";
export const runtime="nodejs";

async function syncShipment(orderId:string,orderNumber:string,deliveryUserId:string|null,status:"accepted"|"declined"|"shipped"|"delivered"){
 const now=new Date();
 const state=status==="accepted"?"assigned":status==="declined"?"pending":status==="shipped"?"in_transit":"delivered";
 const description=status==="accepted"?"Delivery partner accepted the order":status==="declined"?"Delivery assignment released back to the queue":status==="shipped"?"Courier picked up the order and started delivery":"Courier marked the order delivered after customer OTP verification";
 const set:any={status:state,deliveryUserId:deliveryUserId||null};
 if(status==="shipped")set.shippedAt=now;
 if(status==="delivered")set.deliveredAt=now;
 await Shipment.findOneAndUpdate(
  {orderId},
  {$set:set,$setOnInsert:{orderId,orderNumber,method:"local-rider"},$push:{trackingEvents:{status:state,description,occurredAt:now,source:"rider"}}},
  {upsert:true,new:true,runValidators:true,setDefaultsOnInsert:true}
 );
}
export async function PATCH(request:NextRequest,context:{params:Promise<{id:string}>}){
 const session=await readUserSession(request);
 if(!session||session.role!=="delivery")return NextResponse.json({ok:false,error:"Delivery account required"},{status:401});
 const {id}=await context.params;
 if(!mongoose.isValidObjectId(id))return NextResponse.json({ok:false,error:"Invalid order"},{status:400});
 let body:any;try{body=await request.json()}catch{return NextResponse.json({ok:false,error:"Invalid request"},{status:400})}
 if(!["accepted","declined","shipped","delivered"].includes(body?.status))return NextResponse.json({ok:false,error:"Invalid delivery status"},{status:400});
 try{
  await connectToDatabase();
  if(body.status==="accepted"){
   const accepted=await Order.findOneAndUpdate(
    {_id:id,fulfillmentMethod:"delivery",status:"ready",$or:[{deliveryBoyId:null},{deliveryBoyId:session.id}]},
    {$set:{deliveryBoyId:session.id,status:"accepted"},$push:{statusHistory:{status:"accepted",note:"Delivery partner accepted the order",actorRole:"delivery",actorId:String(session.id),createdAt:new Date()}}},
    {new:true,runValidators:true}
   ).select("status orderNumber").lean();
   if(!accepted)return NextResponse.json({ok:false,error:"This order is no longer available. Refresh the delivery list."},{status:409});
   let shipmentSynced=true;try{await syncShipment(id,accepted.orderNumber,session.id,"accepted")}catch(error){shipmentSynced=false;console.error("Delivery accepted but shipment sync failed:",error)}
   return NextResponse.json({ok:true,status:accepted.status,orderNumber:accepted.orderNumber,shipmentSynced});
  }
  if(body.status==="declined"){
   const declined=await Order.findOneAndUpdate(
    {_id:id,deliveryBoyId:session.id,status:"accepted"},
    {$set:{deliveryBoyId:null,status:"ready"},$push:{statusHistory:{status:"ready",note:"Delivery partner declined; order returned to available queue",actorRole:"delivery",actorId:String(session.id),createdAt:new Date()}}},
    {new:true,runValidators:true}
   ).select("status orderNumber").lean();
   if(!declined)return NextResponse.json({ok:false,error:"Only an accepted delivery can be declined."},{status:409});
   let shipmentSynced=true;try{await syncShipment(id,declined.orderNumber,null,"declined")}catch(error){shipmentSynced=false;console.error("Delivery declined but shipment sync failed:",error)}
   return NextResponse.json({ok:true,status:declined.status,shipmentSynced});
  }
  const current=await Order.findOne({_id:id,fulfillmentMethod:"delivery",deliveryBoyId:session.id}).select("status orderNumber paymentMethod deliveryOtpHash deliveryOtpExpiresAt deliveryOtpAttempts").lean();
  if(!current)return NextResponse.json({ok:false,error:"Delivery not assigned to this account"},{status:404});
  const allowed:Record<string,string[]>={ready:["shipped"],accepted:["shipped"],shipped:["delivered"]};
  if(!allowed[current.status]?.includes(body.status))return NextResponse.json({ok:false,error:"This delivery update is not allowed"},{status:409});
  if(body.status==="delivered"){
   if(current.deliveryOtpAttempts>=5)return NextResponse.json({ok:false,error:"Too many incorrect OTP attempts. Ask the store admin to resend a new OTP."},{status:429});
   const code=typeof body.otp==="string"?body.otp.trim():"";
   if(!/^[0-9]{6}$/.test(code)||!current.deliveryOtpHash||!current.deliveryOtpExpiresAt||new Date(current.deliveryOtpExpiresAt).getTime()<Date.now())return NextResponse.json({ok:false,error:"A valid customer delivery OTP is required before handover."},{status:400});
   if(hashOtp(code,"order:"+id)!==current.deliveryOtpHash){await Order.updateOne({_id:id,deliveryBoyId:session.id,status:"shipped"},{$inc:{deliveryOtpAttempts:1}});return NextResponse.json({ok:false,error:"Incorrect delivery OTP."},{status:400})}
   if(current.paymentMethod==="cash-on-delivery"&&body.cashCollected!==true)return NextResponse.json({ok:false,error:"Confirm COD cash collection before completing delivery."},{status:400});
  }
  const update:any={status:body.status};
  if(body.status==="delivered"){update.deliveryOtpHash="";update.deliveryOtpVerifiedAt=new Date();if(current.paymentMethod==="cash-on-delivery")update.paymentStatus="paid";}
  const updated=await Order.findOneAndUpdate(
   {_id:id,deliveryBoyId:session.id,status:current.status},
   {$set:update,$push:{statusHistory:{status:body.status,note:body.status==="shipped"?"Delivery partner started delivery":"Delivery partner collected COD cash, marked Payment Done and delivered the order",actorRole:"delivery",actorId:String(session.id),createdAt:new Date()}}},
   {new:true,runValidators:true}
  ).select("status orderNumber").lean();
  if(!updated)return NextResponse.json({ok:false,error:"Delivery status changed in another session. Refresh your assigned orders."},{status:409});
  let shipmentSynced=true;try{await syncShipment(id,current.orderNumber,session.id,body.status)}catch(error){shipmentSynced=false;console.error("Delivery status saved but shipment sync failed:",error)}
  return NextResponse.json({ok:true,status:updated.status,shipmentSynced});
 }catch{return NextResponse.json({ok:false,error:"Could not update delivery"},{status:503})}
}
