import mongoose, {Schema} from 'mongoose'

const dateschema = new Schema({

    name:{
        type: String,
        required: true,
    },
    phone:{
        type: Number,
        required: true,
    },
    date:{
        type: [Date],
        required: true,
    },
    PatientDate:{
        type: [Date]
        },
    time:{
        type:[String],
        required : true,
    },
    email:{
        type: String ,
        required: true,
        unique: true,
    },
    Prescription: {
        type: [[String]], // Array of strings
      },
      doctor:{
        type: String,
        required:true,
      },
})
export const CustomerDate = mongoose.models.CustomerDate || mongoose.model('CustomerDate' , dateschema)