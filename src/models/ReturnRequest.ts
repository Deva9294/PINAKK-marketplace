import mongoose,{Schema,type Model} from "mongoose";
const ReturnRequestSchema=new Schema({
 orderId:{type:Schema.Types.ObjectId,ref:"Order",required:true,index:true},
 orderNumber:{type:String,required:true,trim:true},
 customerUserId:{type:Schema.Types.ObjectId,ref:"User",required:true,index:true},
 customerName:{type:String,required:true,trim:true},
 customerPhone:{type:String,required:true,trim:true},
 productId:{type:Schema.Types.ObjectId,ref:"Product",required:true},
 productName:{type:String,required:true,trim:true},
 quantity:{type:Number,required:true,min:1,max:20},
 reason:{type:String,enum:["damaged","wrong_item","missing_parts","not_as_described","other"],required:true},
 note:{type:String,trim:true,maxlength:500,default:""},
 status:{type:String,enum:["requested","approved","rejected","received","resolved"],default:"requested",index:true},
 refundStatus:{type:String,enum:["not_applicable","pending_manual","refunded"],default:"not_applicable"},
 adminNote:{type:String,trim:true,maxlength:500,default:""},
 reviewedAt:{type:Date,default:null},
 reviewedBy:{type:String,default:""},
},{timestamps:true,versionKey:false});
ReturnRequestSchema.index({orderId:1,productId:1},{unique:true});
ReturnRequestSchema.index({customerUserId:1,createdAt:-1});
const ReturnRequest=(mongoose.models.ReturnRequest as Model<any>)||mongoose.model("ReturnRequest",ReturnRequestSchema);
export default ReturnRequest;
