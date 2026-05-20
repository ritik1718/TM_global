import { connectdb } from '@/database/db';
import Patient from '@/models/patient';
import { NextResponse } from 'next/server';

export async function POST(req) {
    try {
        await connectdb();
        const data = await req.json();
        
        if (!data.email) {
            return NextResponse.json({ message: "Email is required" }, { status: 400 });
        }

        const existingPatient = await Patient.findOne({ email: data.email });
        if (existingPatient) {
            return NextResponse.json({ message: "Patient account already exists" }, { status: 400 });
        }

        const newPatient = await Patient.create({
            name: data.name,
            phone: data.phone,
            email: data.email,
            gender: data.gender,
            dob: data.dob,
            localaddress: data.localaddress,
            city: data.city,
            state: data.state,
            allergy: data.allergy,
            profilePicture: data.profilePicture || "",
            appointInfo: []
        });

        return NextResponse.json({ message: "Account created successfully", data: newPatient }, { status: 201 });
    } catch (error) {
        console.error("Error creating patient account:", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}
