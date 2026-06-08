import { connectdb } from '@/database/db'
import { Customers } from '@/models/Customers'
import HospitalData from '@/models/HospitalData';
import { NextResponse } from 'next/server'
import { withAuth } from '@/app/lib/authMiddleware'; // Import the auth middleware


/**
 * Handler for POST requests to cancel a patient's appointment.
 * This function updates a customer's appointmentStatus to "CANCLED".
 *
 * @param {object} req - The Next.js request object.
 * @param {object} context - The context object containing URL parameters.
 * @returns {NextResponse} A JSON response indicating success or failure.
 */
import { v2 as cloudinary } from 'cloudinary';
import Doctor from '@/models/doctors';

cloudinary.config({
    cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,      
    api_secret: process.env.CLOUDINARY_API_SECRET, 
    secure: true
});

const getCloudinaryPublicId = (url) => {
    if (!url) return null;
    try {
        const urlParts = url.split('/');
        const filePart = urlParts[urlParts.length - 1];
        return filePart.split('.')[0];
    } catch (error) {
        return null;
    }
};

const handler = async (req, context) => {
    try {
        const { HospCode, PatientEmail } = await context.params;

        if (!HospCode || !PatientEmail) {
            return NextResponse.json(
                { message: "HospCode and PatientEmail parameters are required." },
                { status: 400 }
            );
        }

        await connectdb();

        const hospital = await HospitalData.findOne({ HospCode: HospCode }).populate("customers");
        if (!hospital) {
            return NextResponse.json({ message: "Hospital not found" }, { status: 404 });
        }

        const customer = hospital.customers.find(cust => cust.email === PatientEmail);
        if (!customer) {
            return NextResponse.json({ message: "Patient not found" }, { status: 404 });
        }

        // Delete orphan images from Cloudinary
        if (customer.profilePicture) {
            const publicId = getCloudinaryPublicId(customer.profilePicture);
            if (publicId) {
                try {
                    await cloudinary.uploader.destroy(publicId);
                } catch (imgErr) {
                    console.error("Failed to delete image from Cloudinary:", imgErr);
                }
            }
        }
        
        // Also clean up document images
        if (customer.documents && customer.documents.length > 0) {
            for (const doc of customer.documents) {
                if (doc.imageUrl) {
                    const docPublicId = getCloudinaryPublicId(doc.imageUrl);
                    if (docPublicId) {
                        try {
                            await cloudinary.uploader.destroy(docPublicId);
                        } catch (imgErr) {
                            console.error("Failed to delete document from Cloudinary:", imgErr);
                        }
                    }
                }
            }
        }

        if (customer.paymentStatus === 'Pending') {
            // Completely delete the record if it was pending payment
            await Customers.deleteOne({ _id: customer._id });
            
            // Remove from Hospital
            hospital.customers = hospital.customers.filter(c => c._id.toString() !== customer._id.toString());
            await hospital.save();

            // Remove from Doctor
            if (customer.doctors && customer.doctors.length > 0) {
                for (const docId of customer.doctors) {
                    await Doctor.updateOne(
                        { _id: docId },
                        { $pull: { customers: customer._id } }
                    );
                }
            }

            return NextResponse.json(
                { message: "Pending appointment abandoned and deleted successfully." },
                { status: 200 }
            );
        } else {
            // Just mark as CANCELED
            await Customers.updateOne(
                { _id: customer._id },
                { appointmentStatus: "CANCELED", profilePicture: null, documents: [] }
            );

            return NextResponse.json(
                { message: "Appointment canceled. Contact the doctor if you want to reschedule" },
                { status: 200 }
            );
        }

    } catch (error) {
        console.error("Error updating appointment status:", error);
        return NextResponse.json(
            { message: "An error occurred while canceling the appointment" },
            { status: 500 }
        );
    }
}

// Wrap the handler with the auth middleware.
// This route is now restricted to 'admin', 'doctor', and 'patient' roles.
// For 'doctor' and 'patient', an ownership check is performed to ensure
// they can only cancel appointments they are authorized to manage.
export const POST = withAuth(handler, {
    allowedRoles: ['admin', 'doctor', 'patient'],
    checkOwnership: true,
    ownershipField: 'PatientEmail'
});
