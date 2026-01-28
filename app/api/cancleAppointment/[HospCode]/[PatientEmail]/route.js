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
const handler = async (req, context) => {
    try {
        const { HospCode, PatientEmail } = await context.params;

        // 1. Validate URL parameters
        if (!HospCode || !PatientEmail) {
            return NextResponse.json(
                { message: "HospCode and PatientEmail parameters are required." },
                { status: 400 }
            );
        }

        await connectdb();

        // 2. Find the hospital and customer
        // We use HospitalData and populate customers to find the specific customer
        const hospital = await HospitalData.findOne({ HospCode: HospCode }).populate("customers");

        if (!hospital) {
            return NextResponse.json(
                { message: "Hospital not found" },
                { status: 404 }
            );
        }

        const customer = hospital.customers.find(cust => cust.email === PatientEmail);

        // 3. Check if the customer exists
        if (!customer) {
            return NextResponse.json(
                { message: "Patient not found" },
                { status: 404 }
            );
        }

        // 4. Update the appointment status
        // Use the customer's _id for a direct and efficient update
        await Customers.updateOne(
            { _id: customer._id },
            { appointmentStatus: "CANCELED" }
        );

        return NextResponse.json(
            { message: "Appointment canceled. Contact the doctor if you want to reschedule" },
            { status: 200 }
        );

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
