import mongoose from "mongoose";
import {NextRequest,NextResponse} from "next/server";
import {connectToDatabase} from "@/lib/mongodb";
import {readUserSession} from "@/lib/user-auth";
import Order from "@/models/Order";
import Product from "@/models/Product";
import StockMovement from "@/models/StockMovement";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest,context:{params:Promise<{id:string}>}){
 const session=await readUserSession(request);
 if(!session||session.role!=="customer")return NextResponse.json({ok:false,error:"Please sign in to manage this order."},{status:401});
 const {id}=await context.params;
 if(!mongoose.isValidObjectId(id))return NextResponse.json({ok:false,error:"Invalid order ID."},{status:400});
 let dbSession:mongoose.ClientSession|null=null;
 try{
  await connectToDatabase();
  dbSession=await mongoose.startSession();
  let result:any=null;let failure:"not_found"|"paid"|"stage"|null=null;
  await dbSession.withTransaction(async()=>{
   const order=await Order.findOneAndUpdate(
    {_id:id,customerUserId:session.id,status:{$in:["pending","confirmed","processing","ready"]},paymentStatus:{$ne:"paid"}},
    {$set:{status:"cancelled"},$push:{statusHistory:{status:"cancelled",note:"Customer cancelled order; reserved stock restored",actorRole:"customer",actorId:String(session.id),createdAt:new Date()}}},
    {new:false,session:dbSession}
   );
   if(!order){
    const existing=await Order.findOne({_id:id,customerUserId:session.id}).select("status paymentStatus").session(dbSession).lean();
    if(!existing)failure="not_found";
    else if(existing.paymentStatus==="paid")failure="paid";
    else failure="stage";
    return;
   }
   for(const item of order.items){
    const product=await Product.findOneAndUpdate({_id:item.productId},{$inc:{stock:item.quantity}},{new:false,session:dbSession,projection:{name:1,stock:1}}).lean();
    if(!product)throw new Error("Cannot restore stock: a product in this order no longer exists.");
    await StockMovement.create([{
     productId:item.productId,productName:product.name||item.name,type:"order_rollback",
     quantity:item.quantity,beforeStock:product.stock,afterStock:product.stock+item.quantity,
     reference:order.orderNumber,note:"Customer cancelled unpaid order; reserved stock restored"
    }],{session:dbSession});
   }
   result={orderNumber:order.orderNumber,status:"cancelled"};
  });
  if(failure==="not_found")return NextResponse.json({ok:false,error:"Order not found."},{status:404});
  if(failure==="paid")return NextResponse.json({ok:false,error:"This order has a captured payment. Contact support to request a refund; it cannot be cancelled automatically."},{status:409});
  if(failure==="stage")return NextResponse.json({ok:false,error:"This order can no longer be cancelled online. Contact support for help."},{status:409});
  if(!result)return NextResponse.json({ok:false,error:"Could not cancel this order."},{status:409});
  return NextResponse.json({ok:true,order:result});
 }catch(error){
  console.error("POST /api/account/orders/[id]/cancel failed:",error);
  return NextResponse.json({ok:false,error:"Could not cancel order. No inventory changes were committed."},{status:503});
 }finally{if(dbSession)await dbSession.endSession()}
}
