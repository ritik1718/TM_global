import { connectdb } from '@/database/db';
import { Customers } from '@/models/Customers';
import HospitalData from '@/models/HospitalData';
import Patient from '@/models/patient';
import { NextResponse } from 'next/server';

export async function POST(req, context) {
    try {
        await connectdb(); // Best practice: Connect inside the handler

        // --- NEXT.JS 15 FIX: Await params first ---
        const { HospCode } = await context.params;

        const { date, email, time } = await req.json();

        if (!date || !time || !email ) {
            return NextResponse.json(
                { message: "All fields are required" },
                { status: 400 }
            );
        }

        // Find the hospital with the given hospCode and populate customers
        const hospital = await HospitalData.findOne({ HospCode: HospCode }).populate('customers');
        
        if (!hospital) {
            return NextResponse.json(
                { message: "Hospital not found" },
                { status: 404 }
            );
        }

        // Find the customer within the hospital
        const existingCustomer = hospital.customers.find(cust => cust.email === email);
        
        if (!existingCustomer) {
            return NextResponse.json(
                { message: "Customer not found in this hospital" },
                { status: 404 }
            );
        }
         
        // Update the customer's Pdate, Ptime, and appointmentStatus
        await Customers.updateOne(
            { _id: existingCustomer._id },
            { 
                $push: { Pdate: date, Ptime: time },
                $set: { appointmentStatus: "Approved" }
            }
        );  

        // Create Patient document with basic details if not exists
        const existingPatient = await Patient.findOne({ email: email });
        if (!existingPatient) {
            await Patient.create({
                name: existingCustomer.name,
                phone: existingCustomer.phone,
                email: existingCustomer.email,
                gender: existingCustomer.gender,
                dob: existingCustomer.dob,
                localaddress: existingCustomer.localaddress,
                city: existingCustomer.city,
                state: existingCustomer.state,
                allergy: existingCustomer.allergy,
                profilePicture: existingCustomer.profilePicture,
                appointInfo: [] // Empty object array initially
            });
        }

        return NextResponse.json(
            { message: "Date added successfully" },
            { status: 200 }
        );

    } catch (error) {
        console.error("Error:", error);
        return NextResponse.json(
            { message: "Internal server error" },
            { status: 500 }
        );
    }
}