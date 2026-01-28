import mongoose, { Schema } from "mongoose";

const DoctorSchema = new Schema({
    name: {
        type: String,
        required: true
    },
    email:{
        type: String,
        required:true,
    },
    date: {
        type: Date,
        required: true,
        default: Date.now
    }
})

export const Doctor_Auth =
    mongoose.models.Doctor_Auth || mongoose.model('Doctor_Auth', DoctorSchema)