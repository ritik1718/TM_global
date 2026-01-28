// app/api/prescriptionUpdate/[HospCode]/route.js
import { NextResponse } from 'next/server';
import { connectdb } from '@/database/db';
import { Prescription } from '@/models/Prescription';
import HospitalData from '@/models/HospitalData';
import { withAuth } from '@/app/lib/authMiddleware'; // Import the auth middleware

/**
 * API route to update or create a hospital's prescription template.
 * This route is protected by withAuth middleware, allowing only 'admin' and 'doctor' roles.
 * A PUT request to this endpoint will find the hospital's existing template by HospCode
 * and update it, or create a new template if one doesn't exist.
 */
const handler = async (req, context) => {
    try {
        const { HospCode } = context.params;

        // 1. Validate HospCode from URL params
        if (!HospCode) {
            return NextResponse.json(
                { error: "HospCode parameter is required." },
                { status: 400 }
            );
        }

        // This dynamically gets all 500+ fields (Menu1, Menu1Obj1, etc.) from the request body.
        const data = await req.json();

        await connectdb(); // Ensure database connection is established

        // 2. Find the hospital and populate its prescriptions
        let hospital = await HospitalData.findOne({ HospCode }).populate('prescriptions');

        if (!hospital) {
            return NextResponse.json({ error: "Hospital not found" }, { status: 404 });
        }

        // 3. Check if there's an existing prescription template to update
        let prescription = hospital.prescriptions.length > 0 ? hospital.prescriptions[0] : null;

        if (prescription) {
            // UPDATE LOGIC: Update existing template by assigning all fields from the request data.
            Object.assign(prescription, data);
            await prescription.save();
        } else {
            // CREATE LOGIC: If no template exists, create a new one with all fields from the request data.
            prescription = new Prescription(data);
            await prescription.save();

            // Link the new prescription's ID to the hospital's prescriptions array.
            hospital.prescriptions.push(prescription._id);
            await hospital.save();
        }

        return NextResponse.json(
            { prescription, message: "Prescription template updated successfully" },
            { status: 200 }
        );

    } catch (error) {
        console.error("Error updating prescription template:", error);
        return NextResponse.json(
            { error: "Failed to update prescription template" },
            { status: 500 }
        );
    }
}

// Wrap the handler with your custom middleware for protection.
export const PUT = withAuth(handler, {
    allowedRoles: ['admin', 'doctor']
});
