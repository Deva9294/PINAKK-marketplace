import mongoose from "mongoose";
import {NextRequest,NextResponse} from "next/server";
import {connectToDatabase} from "@/lib/mongodb";
import {readUserSession} from "@/lib/user-auth";
import User from "@/models/User";
import Product from "@/models/Product";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 const session=await readUserSession(request);
 if(!session||session.role!=="customer")return NextResponse.json({ok:false,error:"Customer sign-in required"},{status:401});
 try{
  await connectToDatabase();
  const user=await User.findOne({_id:session.id,active:true}).select("wishlist").lean() as any;
  if(!user)return NextResponse.json({ok:false,error:"Customer account unavailable"},{status:404});
  const ids=(user.wishlist||[]).map((id:any)=>String(id));
  const products=ids.length?await Product.find({_id:{$in:ids},active:true}).select("name slug image price compareAtPrice stock category").lean():[];
  const byId=new Map(products.map((p:any)=>[String(p._id),p]));
  return NextResponse.json({ok:true,items:ids.map((id:string)=>byId.get(id)).filter(Boolean)});
 }catch{return NextResponse.json({ok:false,error:"Wishlist is temporarily unavailable"},{status:503})}
}
export async function POST(request:NextRequest){
 const session=await readUserSession(request);
 if(!session||session.role!=="customer")return NextResponse.json({ok:false,error:"Sign in to save products"},{status:401});
 let body:any;try{body=await request.json()}catch{return NextResponse.json({ok:false,error:"Invalid request"},{status:400})}
 const {productId,action}=body||{};
 if(!mongoose.isValidObjectId(productId)||!["add","remove"].includes(action))return NextResponse.json({ok:false,error:"Invalid wishlist update"},{status:400});
 try{
  await connectToDatabase();
  if(action==="add"){
   const product=await Product.findOne({_id:productId,active:true}).select("_id").lean();
   if(!product)return NextResponse.json({ok:false,error:"This product is no longer available"},{status:404});
  }
  const update=action==="add"?{$addToSet:{wishlist:new mongoose.Types.ObjectId(productId)}}:{$pull:{wishlist:new mongoose.Types.ObjectId(productId)}};
  const user=await User.findOneAndUpdate({_id:session.id,active:true},update,{new:true}).select("wishlist").lean() as any;
  if(!user)return NextResponse.json({ok:false,error:"Customer account unavailable"},{status:404});
  return NextResponse.json({ok:true,ids:(user.wishlist||[]).map((id:any)=>String(id))});
 }catch{return NextResponse.json({ok:false,error:"Could not update wishlist"},{status:503})}
}
