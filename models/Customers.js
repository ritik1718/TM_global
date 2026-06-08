import mongoose, { Schema } from "mongoose";

const CustomerSchema = new Schema({
    name: {
        type: String,
        required: true
    },
    phone:{
        type:Number,
        required:true,
    },
    email:{
        type: String,
        required:true,
    },
    profilePicture:{
        type:String,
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
    
    appointmentStatus: {
        type: String,
    },

    dob: {
        type: Date,
        required: true,
    },

    Pdate:{
        type: [Date],
    },
    
    Ptime:{
        type:[String],
    },
    PatientDate:{
        type: [Date]
        },

   Prescription: {
    type: [[Object]], // Storing medication objects is more flexible
    default: [],
},
prescriptionPDF: {
    type: [String], // <--- CHANGE THIS: An array of URL strings
    default: [],
},

    date: {
        type: Date,
        required: true,
        default: Date.now
    },

    // --- Add this field inside your CustomerSchema ---

   documents: {
        type: [{
            imageUrl: { 
                type: String, 
                required: true 
            },
            noteAboutImage: { 
                type: String 
            }
        }],
        validate: [
            {
                validator: function(arr) {
                    return arr.length <= 12;
                },
                message: 'A patient cannot have more than 12 uploaded images.'
            }
        ],
        default: []
    },

    invitations: {
        type: [String],
        default: []
    },

    formFilled: {
        type: String,
        enum: ['online', 'offline'],
    },

    razorpayOrderId: {
        type: String,
    },
    razorpayPaymentId: {
        type: String,
    },
    feePaid: {
        type: Number,
    },
    paymentStatus: {
        type: String,
        enum: ['Pending', 'halfPaid', 'fullPaid'],
        default: 'Pending',
    },

    doctors: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Doctor',
        default: []
    }]
})

export const Customers =
    mongoose.models.Customers || mongoose.model('Customers', CustomerSchema);

export default Customers;