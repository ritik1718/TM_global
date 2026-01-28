// app/api/dr-profiles/[HospCode]/[Pemail]/route.js
import { NextResponse } from 'next/server';
import { withAuth } from '@/app/lib/authMiddleware';
import { Customers } from '@/models/Customers';
import HospitalData from '@/models/HospitalData';
import { connectdb } from '@/database/db';
import { v2 as cloudinary } from 'cloudinary';

// --- Configure Cloudinary ---
// Ensure your .env.local file has these variables set
cloudinary.config({
    cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
});

/**
 * API route to update a patient's record.
 * This will DELETE all old PDFs from Cloudinary and REPLACE the PDF link in the DB.
 * It will ADD the new prescription data to the patient's existing history.
 */
const handler = async (req, { params }) => {
    try {
        await connectdb(); // Ensure database is connected

        const { HospCode, Pemail } = params;
        const { Prescription, prescriptionPDF: newPrescriptionPDFArray } = await req.json();

        // 1. Validate request parameters and body
        if (!HospCode || !Pemail) {
            return NextResponse.json(
                { error: "HospCode and Email parameters are required." },
                { status: 400 }
            );
        }
        if (!Array.isArray(Prescription) || !Array.isArray(newPrescriptionPDFArray)) {
            return NextResponse.json(
                { error: "Prescription and prescriptionPDF must be arrays." },
                { status: 400 }
            );
        }

        // 2. Find the hospital and patient data
        const hospital = await HospitalData.findOne({ HospCode }).populate('customers');
        if (!hospital) {
            return NextResponse.json({ error: "Hospital not found." }, { status: 404 });
        }

        const customer = hospital.customers.find(cust => cust.email === Pemail);
        if (!customer) {
            return NextResponse.json(
                { error: "Customer not found in this hospital." },
                { status: 404 }
            );
        }

        // 3. Delete ALL old PDFs from Cloudinary
        if (customer.prescriptionPDF && customer.prescriptionPDF.length > 0) {
            console.log(`Found ${customer.prescriptionPDF.length} old PDFs to delete from Cloudinary.`);
            
            const deletionPromises = customer.prescriptionPDF.map(url => {
                const publicIdMatch = url.match(/\/v\d+\/(.+?)\.\w+$/);
                if (publicIdMatch && publicIdMatch[1]) {
                    const publicId = publicIdMatch[1];
                    console.log(`Queueing deletion for Cloudinary asset: ${publicId}`);
                    return cloudinary.uploader.destroy(publicId, { resource_type: 'raw' });
                }
                return Promise.resolve(); 
            });

            await Promise.all(deletionPromises);
            console.log("All previous Cloudinary assets have been processed for deletion.");
        }
        
        // 4. --- MODIFIED: Update the customer's record in MongoDB ---
        await Customers.updateOne(
            { _id: customer._id },
            {
                // Use $set to REPLACE the old PDF array with the new one.
                $set: {
                    prescriptionPDF: newPrescriptionPDFArray,
                },
                // Use $push to ADD new prescription items to the existing history.
                $push: {
                    Prescription: { $each: Prescription }
                }
            }
        );

        return NextResponse.json(
            { message: "Prescription updated successfully." },
            { status: 200 }
        );

    } catch (error) {
        console.error("Error updating Prescription:", error);
        return NextResponse.json(
            { error: "An error occurred while updating the Prescription." },
            { status: 500 }
        );
    }
}

// Wrap the handler with the auth middleware for protection
export const POST = withAuth(handler, {
    allowedRoles: ['admin', 'doctor'],
    checkOwnership: true,
    ownershipField: 'Pemail'
});