import mongoose, { Schema } from "mongoose";

// Define the Pharmacist schema
const pharmacistSchema = new mongoose.Schema({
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
    required: true, // Links this pharmacist to a specific hospital
  },
  phone: {
    type: String,
    required: true,
    trim: true,
  },
  employeeId: {
    type: String,
    required: true,
    trim: true,
    unique: true, // Assuming employee IDs are unique
  },
  department: {
    type: String,
    required: true,
    trim: true,
    // Example: 'Inpatient Pharmacy', 'Outpatient Pharmacy'
  },
  jobTitle: {
    type: String,
    required: true,
    trim: true,
    // Example: 'Clinical Pharmacist', 'Pharmacy Technician'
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
    // Example: 'Pharm.D.', 'B.Pharm'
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
  signature: {
    type: String, // URL or file path, for signing off on prescriptions/logs
    required: false, // May not be required
  },
  profilePicturePublicId: {
    type: String,
    required: false,
  },
  signaturePublicId: {
    type: String,
    required: false,
  },
  isActive: {
    type: Boolean,
    default: true, // Indicates if the pharmacist is currently active
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const Pharmacist = mongoose.models.Pharmacist || mongoose.model('Pharmacist', pharmacistSchema);

export default Pharmacist;
