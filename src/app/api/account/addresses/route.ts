import mongoose from "mongoose";
import {NextRequest,NextResponse} from "next/server";
import {connectToDatabase} from "@/lib/mongodb";
import {readUserSession} from "@/lib/user-auth";
import User from "@/models/User";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const clean=(v:unknown,max:number)=>typeof v==="string"?v.trim().slice(0,max):"";
function validAddress(a:any){return a&&clean(a.line1,200).length>=5&&clean(a.city,100).length>0&&clean(a.state,100).length>0&&/^\d{6}$/.test(clean(a.postalCode,6))}
export async function GET(request:NextRequest){
 const s=await readUserSession(request);if(!s||s.role!=="customer")return NextResponse.json({ok:false,error:"Customer sign-in required"},{status:401});
 try{await connectToDatabase();const u=await User.findOne({_id:s.id,active:true}).select("addresses").lean() as any;if(!u)return NextResponse.json({ok:false,error:"Account unavailable"},{status:404});return NextResponse.json({ok:true,addresses:u.addresses||[]})}catch{return NextResponse.json({ok:false,error:"Address book unavailable"},{status:503})}
}
export async function POST(request:NextRequest){
 const s=await readUserSession(request);if(!s||s.role!=="customer")return NextResponse.json({ok:false,error:"Customer sign-in required"},{status:401});
 let b:any;try{b=await request.json()}catch{return NextResponse.json({ok:false,error:"Invalid request"},{status:400})}
 try{
  await connectToDatabase();const u=await User.findOne({_id:s.id,active:true});if(!u)return NextResponse.json({ok:false,error:"Account unavailable"},{status:404});
  const action=b?.action;
  if(action==="delete"||action==="default"){
   if(!mongoose.isValidObjectId(b.addressId))return NextResponse.json({ok:false,error:"Invalid address"},{status:400});
   const item=u.addresses.id(b.addressId);if(!item)return NextResponse.json({ok:false,error:"Address not found"},{status:404});
   if(action==="delete"){item.deleteOne();if(u.addresses.length&& !u.addresses.some((a:any)=>a.isDefault))u.addresses[0].isDefault=true}
   else {u.addresses.forEach((a:any)=>a.isDefault=String(a._id)===String(item._id))}
  }else if(action==="save"){
   const a=b.address;if(!validAddress(a))return NextResponse.json({ok:false,error:"Enter address, city, state and a valid 6-digit PIN code"},{status:400});
   const data={label:clean(a.label,30)||"Home",line1:clean(a.line1,200),line2:clean(a.line2,200),city:clean(a.city,100),state:clean(a.state,100),postalCode:clean(a.postalCode,6),isDefault:!!a.isDefault};
   if(b.addressId){if(!mongoose.isValidObjectId(b.addressId))return NextResponse.json({ok:false,error:"Invalid address"},{status:400});const item=u.addresses.id(b.addressId);if(!item)return NextResponse.json({ok:false,error:"Address not found"},{status:404});Object.assign(item,data)}
   else {if(u.addresses.length>=10)return NextResponse.json({ok:false,error:"You can save up to 10 addresses"},{status:400});u.addresses.push(data)}
   if(data.isDefault||u.addresses.length===1){u.addresses.forEach((a:any)=>a.isDefault=String(a._id)===String(b.addressId||u.addresses[u.addresses.length-1]._id))}
  }else return NextResponse.json({ok:false,error:"Unsupported address action"},{status:400});
  await u.save();return NextResponse.json({ok:true,addresses:u.addresses})
 }catch{return NextResponse.json({ok:false,error:"Could not save address"},{status:503})}
}
