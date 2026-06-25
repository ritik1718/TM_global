import { connectdb } from '@/database/db';
import Patient from '@/models/patient';
import { NextResponse } from 'next/server';

export async function PUT(req, { params }) {
    try {
        await connectdb();
        const { email } = params;
        const data = await req.json();

        if (!email) {
            return NextResponse.json({ message: "Email is required" }, { status: 400 });
        }

        // Prevent updating the email field
        delete data.email;

        const updatedPatient = await Patient.findOneAndUpdate(
            { email: email },
            { $set: data },
            { new: true }
        );

        if (!updatedPatient) {
            return NextResponse.json({ message: "Patient not found" }, { status: 404 });
        }

        return NextResponse.json({ message: "Profile updated successfully", data: updatedPatient }, { status: 200 });
    } catch (error) {
        console.error("Error updating patient profile:", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}
