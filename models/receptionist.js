import mongoose, { Schema } from "mongoose";

// Define the Receptionist schema
const receptionistSchema = new mongoose.Schema({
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
  HospCode: {
    type: String,
    required: true, // Links this receptionist to a specific hospital
  },
  phone: {
    type: String,
    required: true,
    trim: true,
  },
  department: {
    type: String,
    required: true,
    trim: true,
    default: 'Administration', // A sensible default
  },
  jobTitle: {
    type: String,
    required: true,
    trim: true,
    default: 'Receptionist', // A sensible default
  },
  experience: {
    type: Number, // Years of experience
    required: true,
    min: 0,
  },
  qualification: {
    type: String, // For degrees or certifications
    required: true,
    trim: true,
    // Example: 'High School Diploma', 'B.A. Hospitality'
  },
  availability: {
    days: {
      type: [String], // e.g., ['Monday', 'Tuesday']
      required: true,
    },
    timeSlots: {
      type: [String], // e.g., ['08:00-16:00', '16:00-23:00']
      required: true,
    },
  },
  profilePicture: {
    type: String, // URL or file path
    required: false, // Optional
  },
  // --- ADD THIS FIELD ---
  profilePicturePublicId: {
    type: String, // Public ID from Cloudinary
    required: false,
  },
  // ----------------------
  isActive: {
    type: Boolean,
    default: true, // Indicates if the employee is currently active
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const Receptionist = mongoose.models.Receptionist || mongoose.model('Receptionist', receptionistSchema);

export default Receptionist;
