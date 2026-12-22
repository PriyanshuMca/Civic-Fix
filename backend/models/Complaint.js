const mongoose = require('mongoose');
const STATUS = ['Pending','Assigned','In Progress','Resolved','Verified','Rejected'];
const progressEntrySchema = new mongoose.Schema({
 status:{type:String,enum:STATUS,required:true}, department:{type:String,default:'Unassigned'},
 note:{type:String,trim:true,default:''}, updatedBy:{type:String,default:'System'}, timestamp:{type:Date,default:Date.now}
},{_id:false});
const complaintSchema = new mongoose.Schema({
 // Newer frontend/API fields
 trackingId:{type:String,unique:true,sparse:true,index:true},
 title:{type:String,required:true,trim:true}, description:{type:String,required:true},
 category:{type:String,default:'General'}, priority:{type:String,enum:['Low','Medium','High','Critical'],default:'Medium'},
 department:{type:String,default:'Unassigned'}, status:{type:String,enum:STATUS,default:'Pending'},
 location:{type:mongoose.Schema.Types.Mixed,default:''}, imageUrl:{type:String,default:''},
 aiAnalysis:{type:mongoose.Schema.Types.Mixed,default:()=>({})},
 createdBy:{type:mongoose.Schema.Types.ObjectId,ref:'User',default:null},
 assignedTo:{type:mongoose.Schema.Types.ObjectId,ref:'User',default:null},
 // Extended workflow fields from the other backend
 trackingCode:{type:String,unique:true,sparse:true,index:true},
 reporterName:{type:String,default:''}, reporterEmail:{type:String,default:''},
 verification:{isVerified:{type:Boolean,default:false},verifiedBy:{type:String,default:null},verifiedAt:{type:Date,default:null},notes:{type:String,default:''},proofUrl:{type:String,default:''}},
 progressHistory:{type:[progressEntrySchema],default:[]}
},{timestamps:true});
complaintSchema.index({status:1,createdAt:-1});
module.exports = mongoose.models.Complaint || mongoose.model('Complaint',complaintSchema);
