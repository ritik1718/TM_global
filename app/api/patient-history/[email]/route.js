import { connectdb } from '@/database/db';
import Patient from '@/models/patient';
import { NextResponse } from 'next/server';

export async function GET(req, context) {
    try {
        await connectdb();
        // Fixed context await for next 15 compatibility
        const { email } = await context.params;

        if (!email) {
            return NextResponse.json({ message: "Email is required" }, { status: 400 });
        }

        const patient = await Patient.findOne({ email });

        if (!patient) {
            return NextResponse.json({ message: "No history found", data: null }, { status: 200 }); 
        }

        return NextResponse.json({ message: "History fetched", data: patient }, { status: 200 });
    } catch (error) {
        console.error("Error fetching patient history:", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}
