import mongoose, { Schema } from "mongoose";

// Define the Technician schema
const technicianSchema = new mongoose.Schema({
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
    required: true, // Links this technician to a specific hospital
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
    // Example: 'Radiology', 'Laboratory', 'Pharmacy', 'Surgical'
  },
  jobTitle: {
    type: String,
    required: true,
    trim: true,
    // Example: 'MRI Technician', 'Phlebotomist', 'Pharmacy Tech'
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
    // Example: 'ARRT (R)', 'ASCP CPhT', 'B.S. Medical Technology'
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
    required: false, // Unlike a doctor, this might be optional
  },
  signature: {
    type: String, // URL or file path, for signing off on reports/logs
    required: false, // May not be required for all technicians
  },
  isActive: {
    type: Boolean,
    default: true, // Indicates if the technician is currently active
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const Technician = mongoose.models.Technician || mongoose.model('Technician', technicianSchema);

export default Technician;