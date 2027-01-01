import mongoose from "mongoose";
import {NextRequest,NextResponse} from "next/server";
import {connectToDatabase} from "@/lib/mongodb";
import {isAdminRequest} from "@/lib/admin-auth";
import DeliveryApplication from "@/models/DeliveryApplication";
import User from "@/models/User";
import {phoneLookupValues} from "@/lib/user-auth";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 if(!(await isAdminRequest(request)))return NextResponse.json({ok:false,error:"Unauthorized"},{status:401});
 try{await connectToDatabase();const applications=await DeliveryApplication.find({}).sort({createdAt:-1}).limit(200).lean();return NextResponse.json({ok:true,applications:applications.map((a:any)=>({...a,passwordHash:undefined}))})}
 catch(error){console.error("Admin delivery applications lookup failed:",error);return NextResponse.json({ok:false,error:"Could not load delivery applications"},{status:503})}
}
export async function PATCH(request:NextRequest){
 if(!(await isAdminRequest(request)))return NextResponse.json({ok:false,error:"Unauthorized"},{status:401});
 let body:any;try{body=await request.json()}catch{return NextResponse.json({ok:false,error:"Invalid request"},{status:400})}
 const id=typeof body?.id==="string"?body.id:"",status=body?.status;
 if(!mongoose.isValidObjectId(id)||!["approved","rejected"].includes(status))return NextResponse.json({ok:false,error:"Invalid application or decision"},{status:400});
 try{
  await connectToDatabase();
  const application=await DeliveryApplication.findById(id).select("+passwordHash");
  if(!application)return NextResponse.json({ok:false,error:"Application not found"},{status:404});
  if(application.status!=="pending")return NextResponse.json({ok:false,error:"This application has already been reviewed"},{status:409});
  if(status==="approved"){
   const duplicateConditions:Record<string,unknown>[]=[{phone:{$in:phoneLookupValues(application.phone)}}];if(application.email)duplicateConditions.push({email:application.email});const duplicate=await User.findOne({$or:duplicateConditions}).select("_id").lean();
   if(duplicate)return NextResponse.json({ok:false,error:"A user account already exists for this mobile number. Resolve the duplicate before approval."},{status:409});
   await User.create({name:application.name,phone:application.phone,...(application.email?{email:application.email}:{}),passwordHash:application.passwordHash,role:"delivery",active:true,deliveryProfile:{city:application.city,vehicleType:application.vehicleType,vehicleNumber:application.vehicleNumber,emergencyContact:application.emergencyContact,verifiedAt:new Date()}});
  }
  application.status=status;application.reviewedAt=new Date();application.reviewedBy="admin";application.reviewNote=typeof body.note==="string"?body.note.slice(0,500):"";await application.save();
  return NextResponse.json({ok:true,status:application.status,message:status==="approved"?"Application approved and delivery login activated.":"Application rejected."});
 }catch(error){console.error("Admin delivery application review failed:",error);return NextResponse.json({ok:false,error:"Could not review application. Check for an existing account or database error."},{status:503})}
}
