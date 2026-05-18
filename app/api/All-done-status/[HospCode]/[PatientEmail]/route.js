import { connectdb } from '@/database/db'
import { Customers } from '@/models/Customers'
import HospitalData from '@/models/HospitalData';
import Patient from '@/models/patient';
import Doctor from '@/models/doctors';
import { NextResponse } from 'next/server'
import { withAuth } from '@/app/lib/authMiddleware'; // Import the auth middleware


/**
 * Handler for POST requests to finalize a patient's appointment.
 * This function archives the appointment into the Patient schema's appointInfo,
 * then deletes the temporary customer record and removes it from HospitalData.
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
        // Populate hospitalDetails (for name) and customers (with their doctors)
        const hospital = await HospitalData.findOne({ HospCode: HospCode })
            .populate('hospitalDetails')
            .populate({
                path: 'customers',
                populate: { path: 'doctors' }
            });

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

        // 4. Archive the appointment into Patient history
        const doctorName = customer.doctors && customer.doctors.length > 0 ? customer.doctors[0].name : "Unknown Doctor";
        const hospitalName = hospital.hospitalDetails ? hospital.hospitalDetails.hospitalName : "Unknown Hospital";

        const newAppointInfo = {
            hospitalName: hospitalName,
            HospCode: HospCode,
            Prescription: customer.Prescription || [],
            documents: customer.documents || [],
            prescriptionPDF: customer.prescriptionPDF || [],
            doctorName: doctorName,
            date: new Date()
        };

        const existingPatient = await Patient.findOne({ email: PatientEmail });
        if (existingPatient) {
            await Patient.updateOne(
                { _id: existingPatient._id },
                { $push: { appointInfo: newAppointInfo } }
            );
        } else {
            await Patient.create({
                name: customer.name,
                phone: customer.phone,
                email: customer.email,
                gender: customer.gender,
                dob: customer.dob,
                localaddress: customer.localaddress,
                city: customer.city,
                state: customer.state,
                allergy: customer.allergy,
                profilePicture: customer.profilePicture,
                appointInfo: [newAppointInfo]
            });
        }

        // 5. Delete the temporary customer record
        await Customers.findByIdAndDelete(customer._id);

        // 6. Remove the customer reference from HospitalData
        await HospitalData.updateOne(
            { _id: hospital._id },
            { $pull: { customers: customer._id } }
        );

        // 7. Remove the customer reference from associated Doctors
        if (customer.doctors && customer.doctors.length > 0) {
            await Doctor.updateMany(
                { _id: { $in: customer.doctors.map(d => d._id) } },
                { $pull: { customers: customer._id } }
            );
        }

        return NextResponse.json(
            { message: "Appointment finalized and archived successfully" },
            { status: 200 }
        );

    } catch (error) {
        console.error("Error updating appointment status:", error);
        return NextResponse.json(
            { message: "An error occurred while Finalizing the appointment" },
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
