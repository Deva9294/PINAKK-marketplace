import mongoose,{Schema,type Model} from "mongoose";
const DeliveryApplicationSchema=new Schema({
 name:{type:String,required:true,trim:true,maxlength:100},
 phone:{type:String,required:true,trim:true,maxlength:16,index:true},
 email:{type:String,trim:true,lowercase:true,maxlength:254,default:""},
 passwordHash:{type:String,required:true,select:false},
 city:{type:String,required:true,trim:true,maxlength:100},
 vehicleType:{type:String,enum:["bicycle","motorcycle","scooter","car","other"],required:true},
 vehicleNumber:{type:String,required:true,trim:true,uppercase:true,maxlength:20},
 emergencyContact:{type:String,required:true,trim:true,maxlength:16},
 status:{type:String,enum:["pending","approved","rejected"],default:"pending",index:true},
 reviewNote:{type:String,trim:true,maxlength:500,default:""},
 reviewedAt:{type:Date,default:null},
 reviewedBy:{type:String,default:""}
},{timestamps:true,versionKey:false});
DeliveryApplicationSchema.index({phone:1,status:1});
const DeliveryApplication=(mongoose.models.DeliveryApplication as Model<any>)||mongoose.model("DeliveryApplication",DeliveryApplicationSchema);
export default DeliveryApplication;
