import mongoose, { Schema } from "mongoose";

const PatientSchema = new Schema({
    name: {
        type: String,
        required: true
    },
    phone: {
        type: Number,
        required: true,
    },
    email: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    profilePicture: {
        type: String,
    },
    gender: {
        type: String,
        required: true
    },
    localaddress: {
        type: String,
        required: true
    },
    city: {
        type: String,
        required: true
    },
    state: {
        type: String,
        required: true
    },
    allergy: {
        type: String,
    },
    dob: {
        type: Date,
        required: true,
    },
    appointInfo: [{
        hospitalName: { type: String },
        HospCode: { type: String },
        Prescription: { 
            type: [[Object]], 
            default: [] 
        },
        prescriptionPDF: { 
            type: [String], 
            default: [] 
        },
        documents: {
            type: [{
                imageUrl: { type: String, required: true },
                noteAboutImage: { type: String }
            }],
            default: []
        },
        doctorName: { type: String },
        date: { type: Date, default: Date.now }
    }],
    createdAt: {
        type: Date,
        default: Date.now
    }
});

export const Patient = mongoose.models.Patient || mongoose.model('Patient', PatientSchema);
export default Patient;
