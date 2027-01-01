import mongoose from "mongoose";
import {NextRequest,NextResponse} from "next/server";
import {isAdminRequest} from "@/lib/admin-auth";
import {connectToDatabase} from "@/lib/mongodb";
import ReturnRequest from "@/models/ReturnRequest";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 if(!(await isAdminRequest(request)))return NextResponse.json({ok:false,error:"Unauthorized"},{status:401});
 try{await connectToDatabase();const status=request.nextUrl.searchParams.get("status");const filter=status&&["requested","approved","rejected","received","resolved"].includes(status)?{status}:{};const requests=await ReturnRequest.find(filter).sort({createdAt:-1}).limit(200).lean();return NextResponse.json({ok:true,requests})}catch{return NextResponse.json({ok:false,error:"Could not load return requests"},{status:503})}
}
export async function PATCH(request:NextRequest){
 if(!(await isAdminRequest(request)))return NextResponse.json({ok:false,error:"Unauthorized"},{status:401});
 let b:any;try{b=await request.json()}catch{return NextResponse.json({ok:false,error:"Invalid request"},{status:400})}
 if(!mongoose.isValidObjectId(b?.requestId)||!["approved","rejected","received","resolved"].includes(b?.status)||typeof b.adminNote!=="undefined"&&(typeof b.adminNote!=="string"||b.adminNote.length>500))return NextResponse.json({ok:false,error:"Invalid review update"},{status:400});
 try{await connectToDatabase();const item=await ReturnRequest.findById(b.requestId);if(!item)return NextResponse.json({ok:false,error:"Return request not found"},{status:404});const allowed:Record<string,string[]>={requested:["approved","rejected"],approved:["received","rejected"],received:["resolved"],rejected:[],resolved:[]};if(!allowed[item.status]?.includes(b.status))return NextResponse.json({ok:false,error:"This return status transition is not allowed"},{status:409});item.status=b.status;item.adminNote=typeof b.adminNote==="string"?b.adminNote.trim():"";item.reviewedAt=new Date();item.reviewedBy="admin";if(b.status==="resolved"&&item.refundStatus==="pending_manual")item.refundStatus="pending_manual";await item.save();return NextResponse.json({ok:true,request:item})}catch{return NextResponse.json({ok:false,error:"Could not update return request"},{status:503})}
}
