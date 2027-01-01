import mongoose from "mongoose";
import {NextRequest,NextResponse} from "next/server";
import {connectToDatabase} from "@/lib/mongodb";
import {readUserSession,phoneLookupValues} from "@/lib/user-auth";
import Order from "@/models/Order";
import User from "@/models/User";
import ReturnRequest from "@/models/ReturnRequest";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 const s=await readUserSession(request);if(!s||s.role!=="customer")return NextResponse.json({ok:false,error:"Customer sign-in required"},{status:401});
 try{await connectToDatabase();const items=await ReturnRequest.find({customerUserId:s.id}).sort({createdAt:-1}).limit(100).lean();return NextResponse.json({ok:true,requests:items})}catch{return NextResponse.json({ok:false,error:"Could not load return requests"},{status:503})}
}
export async function POST(request:NextRequest){
 const s=await readUserSession(request);if(!s||s.role!=="customer")return NextResponse.json({ok:false,error:"Customer sign-in required"},{status:401});
 let b:any;try{b=await request.json()}catch{return NextResponse.json({ok:false,error:"Invalid request"},{status:400})}
 if(!mongoose.isValidObjectId(b?.orderId)||!mongoose.isValidObjectId(b?.productId)||!Number.isInteger(b?.quantity)||b.quantity<1||b.quantity>20||!["damaged","wrong_item","missing_parts","not_as_described","other"].includes(b?.reason)||typeof b.note!=="undefined"&&(typeof b.note!=="string"||b.note.length>500))return NextResponse.json({ok:false,error:"Check the return details and quantity"},{status:400});
 try{
  await connectToDatabase();
  const user=await User.findOne({_id:s.id,active:true}).select("name phone").lean() as any;
  if(!user)return NextResponse.json({ok:false,error:"Customer account unavailable"},{status:404});
  const order=await Order.findOne({_id:b.orderId,status:"delivered",$or:[{customerUserId:s.id},{customerUserId:null,"customer.phone":{$in:phoneLookupValues(user.phone)}}]}).select("orderNumber items createdAt paymentStatus").lean() as any;
  if(!order)return NextResponse.json({ok:false,error:"Only your delivered orders can be returned"},{status:409});
  const age=Date.now()-new Date(order.createdAt).getTime();
  if(age>7*24*60*60*1000)return NextResponse.json({ok:false,error:"The 7-day return request window has ended"},{status:409});
  const item=order.items.find((x:any)=>String(x.productId)===String(b.productId));
  if(!item||b.quantity>item.quantity)return NextResponse.json({ok:false,error:"Selected item or quantity does not match this order"},{status:400});
  const existing=await ReturnRequest.findOne({orderId:order._id,productId:b.productId});
  if(existing)return NextResponse.json({ok:false,error:"A return request already exists for this product in this order"},{status:409});
  const created=await ReturnRequest.create({orderId:order._id,orderNumber:order.orderNumber,customerUserId:s.id,customerName:user.name,customerPhone:user.phone,productId:b.productId,productName:item.name,quantity:b.quantity,reason:b.reason,note:typeof b.note==="string"?b.note.trim():"",refundStatus:order.paymentStatus==="paid"?"pending_manual":"not_applicable"});
  return NextResponse.json({ok:true,request:created}, {status:201});
 }catch(error:any){if(error?.code===11000)return NextResponse.json({ok:false,error:"A return request already exists for this product in this order"},{status:409});return NextResponse.json({ok:false,error:"Could not submit return request"},{status:503})}
}
