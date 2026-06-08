import mongoose, { Schema } from "mongoose";

// Define the Doctor schema
const doctorSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
  },
  HospCode:{
    type: String,
    required: true
  },
  phone: {
    type: String,
    required: true,
    trim: true,
  },
  specialization: {
    type: String,
    required: true,
    trim: true,
  },
  experience: {
    type: Number, // Years of experience
    required: true,
    min: 0,
  },
  fee: {
    type: Number,
    required: true,
    default: 500, // Optional default to prevent crashes with old data
  },
  qualification: {
    type: String,
    required: true,
    trim: true,
  },
  availability: {
    days: {
      type: [String], // e.g., ['Monday', 'Tuesday']
      required: true,
    },
    timeSlots: {
      type: [String], // e.g., ['10:00-12:00', '14:00-16:00']
      required: true,
    },
  },
  profilePicture: {
    type: String, // URL or file path to the profile picture
    required: true, // Make it mandatory to upload a profile picture
  },
  signature: {
    type: String, // URL or file path to the profile picture
    required: true, // Make it mandatory to upload a profile picture
  },

  isActive: {
    type: Boolean,
    default: true, // Indicates if the doctor is currently active
  },
  customers: [{
    type: Schema.Types.ObjectId,
    ref: 'Customers'
  }],
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// Check if the model exists before creating it (prevents overwrite errors during hot reloading)
const Doctor = mongoose.models.Doctor || mongoose.model('Doctor', doctorSchema);

// --- CHANGE THIS LINE ---
export default Doctor;