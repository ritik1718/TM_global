import { connectdb } from '@/database/db';
import Patient from '@/models/patient';
import { NextResponse } from 'next/server';

export async function GET(req) {
    try {
        await connectdb();
        const { searchParams } = new URL(req.url);
        const email = searchParams.get("email");

        if (!email) {
            return NextResponse.json({ message: "Email is required" }, { status: 400 });
        }

        const patient = await Patient.findOne({ email });
        if (!patient) {
            return NextResponse.json({ message: "Patient not found", exists: false }, { status: 200 });
        }

        return NextResponse.json({ message: "Patient fetched", exists: true, data: patient }, { status: 200 });
    } catch (error) {
        console.error("Error fetching patient details:", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}
