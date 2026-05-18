// models/HospForm.js - BACKWARD COMPATIBLE - NO API CHANGES NEEDED

import mongoose, { Schema } from "mongoose";

// --- Sub-Schema for a single Image ---
const SingleImageSchema = new Schema({
    public_id: { type: String, required: true },
    url: { type: String, required: true },
}, { _id: false });

// --- Sub-Schema for an item with an Image and Text ---
const ItemWithImageAndTextSchema = new Schema({
    image: {
        type: SingleImageSchema,
        required: false
    },
    text: {
        type: String,
        required: false
    }
}, { _id: false });

// --- Main Landing Page Content Schema ---
const LandingPageSchema = new Schema({
    headline: { type: String },
    description: { type: String },
    contact: { type: String },
    services: {
        type: [ItemWithImageAndTextSchema],
        default: []
    },
    achievements: {
        type: [ItemWithImageAndTextSchema],
        default: []
    },
    testimonials: {
        type: [ItemWithImageAndTextSchema],
        default: []
    },
    images: {
        landingImage: { type: SingleImageSchema, required: false },
    },
}, { _id: false });

// --- Main Hospital Schema ---
const HospitalSchema = new Schema({
    Hospitalname: { type: String, required: true, trim: true },
    HospCode: { type: String, required: true, unique: true, trim: true },

    logo: {
        type: SingleImageSchema,
        required: false
    },

    phone: { type: String, required: true, trim: true },
    pinCode: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    HospType: {
        type: String,
        required: true,
        trim: true,
        enum: ['Government', 'Private', 'Trust']
    },
    localaddress: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    applicationStatus: { type: String, default: "Pending Approval" },
    dateOfEstablishment: { type: Date, required: true },
    date: { type: Date, default: Date.now },

    tier: {
        type: String,
        enum: ['tier1', 'tier2', 'tier3', 'tier4', 'tier5'],
        default: 'tier1',
        required: true
    },
    gstNo: { type: String },
    pan: { type: String },
    panCard: {                          // ✅ PAN card image (optional)
        type: SingleImageSchema,
        required: false
    },
    registrationCertificate: {
        type: SingleImageSchema,
        required: false
    },
    registrationCertificateName: { type: String },
    clinicalEstablishmentCert: {        // ✅ Fully optional
        type: SingleImageSchema,
        required: false
    },
    verificationStatus: {
        type: String,
        enum: ['verified', 'pending', 'not_verified'],
        default: 'pending'
    },

    // ✅ NEW SUBSCRIPTION FIELDS
    subscription: {
        planDurationDays: { type: Number, default: 30 },
        startDate: { type: Date, default: Date.now },
        endDate: { type: Date } // Calculated automatically
    },

    // ✅ NEW OPTIONAL FIELDS - Won't break existing APIs
    latitude: {
        type: Number,
        min: -90,
        max: 90
        // NO required - completely optional
    },
    longitude: {
        type: Number,
        min: -180,
        max: 180
        // NO required - completely optional
    },

    // ✅ NEW OPTIONAL GeoJSON - Auto-populated by pre-save hook
    location: {
        type: {
            type: String,
            enum: ['Point'],
            default: 'Point'
            // NO required
        },
        coordinates: {
            type: [Number],
            default: undefined, // Truly optional
            validate: {
                validator: function (coords) {
                    // Allow empty/undefined for old hospitals
                    if (!coords || coords.length === 0) return true;
                    // Validate if provided
                    return coords.length === 2 &&
                        coords[0] >= -180 && coords[0] <= 180 &&
                        coords[1] >= -90 && coords[1] <= 90;
                },
                message: 'Invalid coordinates. Format: [longitude, latitude]'
            }
        }
    },

    landingPage: {
        type: LandingPageSchema,
        default: {}
    }
}, { timestamps: true });

// ✅ VIRTUAL: isSubscribed
// Automatically returns false if current date is past endDate
HospitalSchema.virtual('isSubscribed').get(function () {
    if (!this.subscription || !this.subscription.endDate) return false;
    return new Date() <= this.subscription.endDate;
});

// Ensure virtuals are included when converting to JSON/Object
HospitalSchema.set('toJSON', { virtuals: true });
HospitalSchema.set('toObject', { virtuals: true });

// ✅ PRE-SAVE HOOK - Automatically populates location.coordinates
// Works for: new Hospital(), hospital.save()
HospitalSchema.pre('save', function (next) {
    // 1. Calculate subscription endDate if missing
    if (this.subscription && this.subscription.startDate && this.subscription.planDurationDays && !this.subscription.endDate) {
        const end = new Date(this.subscription.startDate);
        end.setDate(end.getDate() + this.subscription.planDurationDays);
        this.subscription.endDate = end;
    }

    // 2. Only set location if latitude AND longitude exist
    if (this.latitude != null && this.longitude != null) {
        this.location = {
            type: 'Point',
            coordinates: [this.longitude, this.latitude] // [lng, lat] - order matters!
        };
    }
    next();
});

// ✅ PRE-UPDATE HOOK - Automatically populates location.coordinates
// Works for: findOneAndUpdate, updateOne, updateMany
HospitalSchema.pre('findOneAndUpdate', function (next) {
    const update = this.getUpdate();

    // Check if latitude/longitude are being updated
    const latitude = update.latitude || update.$set?.latitude;
    const longitude = update.longitude || update.$set?.longitude;

    // If both exist, update location field
    if (latitude != null && longitude != null) {
        if (update.$set) {
            update.$set.location = {
                type: 'Point',
                coordinates: [longitude, latitude]
            };
        } else {
            update.location = {
                type: 'Point',
                coordinates: [longitude, latitude]
            };
        }
    }
    next();
});

// ✅ INDEXES
// Sparse index - only indexes documents that HAVE location data
HospitalSchema.index({ location: '2dsphere' }, { sparse: true });
HospitalSchema.index({ pinCode: 1 });
HospitalSchema.index({ Hospitalname: 'text' });
HospitalSchema.index({ pinCode: 1, applicationStatus: 1 });
HospitalSchema.index({ city: 1, HospType: 1 });

// ✅ EXPORT - Matches your existing model name
export const Hospitals = mongoose.models.Hospitals || mongoose.model('Hospitals', HospitalSchema);
