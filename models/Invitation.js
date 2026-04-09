import mongoose from 'mongoose';

const invitationSchema = new mongoose.Schema(
    {
        invitationCode: {
            type: String,
            required: true,
            unique: true,
            uppercase: true,
            index: true,
        },
        fromHospCode: {
            type: String,
            required: true,
        },
        toHospCode: {
            type: String,
            required: true,
        },
        fromDoctorEmail: {
            type: String,
            required: true,
            lowercase: true,
        },
        toDoctorEmail: {
            type: String,
            required: true,
            lowercase: true,
        },
        patientId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Customers',
            required: true,
        },
        patientName: {
            type: String,
            required: true,
        },
        patientEmail: {
            type: String,
        },
        status: {
            type: String,
            enum: ['pending', 'accepted', 'rejected', 'expired'],
            default: 'pending',
        },
        createdAt: {
            type: Date,
            default: Date.now,
        },
        expiresAt: {
            type: Date,
            default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
            index: true,
        },
        acceptedAt: {
            type: Date,
        },
        rejectedAt: {
            type: Date,
        },
    },
    { timestamps: true }
);

// Auto-expire invitations
invitationSchema.pre('save', async function () {
    if (this.isNew && new Date() > this.expiresAt) {
        this.status = 'expired';
    }
});

export default mongoose.models.Invitation || mongoose.model('Invitation', invitationSchema);
