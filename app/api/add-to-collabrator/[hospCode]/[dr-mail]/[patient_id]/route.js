import { connectdb } from '@/database/db';
import HospitalData from '@/models/HospitalData';
import Doctor from '@/models/doctors';
import { NextResponse } from 'next/server';
import { withAuth } from '@/app/lib/authMiddleware';

export const POST = withAuth(async (req, context) => {
    try {
        // 1. Connect to Database
        await connectdb();

        // 2. NEXT.JS 15 FIX: Await params
        const { hospCode, patient_id } = await context.params;
        const drMail = (await context.params)['dr-mail'];

        // 3. Validate Parameters
        if (!hospCode || !drMail || !patient_id) {
            return NextResponse.json(
                { message: "Missing required parameters: hospCode, dr-mail, patient_id" },
                { status: 400 }
            );
        }

        // 4. Find Hospital by HospCode
        const hospital = await HospitalData.findOne({ HospCode: hospCode });

        if (!hospital) {
            return NextResponse.json(
                { message: "Hospital not found" },
                { status: 404 }
            );
        }

        // 5. Check if patient already in hospital customers
        if (!hospital.customers.includes(patient_id)) {
            hospital.customers.push(patient_id);
            await hospital.save();
        }

        // 6. Find Doctor by Email
        const doctor = await Doctor.findOne({ email: drMail.toLowerCase() });

        if (!doctor) {
            return NextResponse.json(
                { message: "Doctor not found" },
                { status: 404 }
            );
        }

        // 7. Initialize customers array if not exists and add patient
        if (!doctor.customers) {
            doctor.customers = [];
        }

        if (!doctor.customers.includes(patient_id)) {
            doctor.customers.push(patient_id);
            await doctor.save();
        }

        return NextResponse.json(
            { 
                message: "Patient successfully added as collaborator", 
                hospital: hospital.HospCode,
                doctor: doctor.email,
                patientId: patient_id
            },
            { status: 201 }
        );

    } catch (error) {
        console.error("Error adding patient to collaborator:", error);
        return NextResponse.json(
            { error: `Failed to add collaborator: ${error.message}` },
            { status: 500 }
        );
    }
}, { allowedRoles: ['admin', 'doctor'] });
