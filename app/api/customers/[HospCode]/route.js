import { connectdb } from '@/database/db';
import {Customers} from '@/models/Customers'; // CHANGED: Default import (removed curly braces)
import HospitalData from '@/models/HospitalData';
import { NextResponse } from 'next/server';

export async function POST(req, context) {
    try {
        // 1. Connect to Database
        await connectdb();

        // 2. NEXT.JS 15 FIX: Await params
        // You correctly identified that params must be awaited now
        const { HospCode } = await context.params;

        // 3. Parse Body
        const data = await req.json();
        const { 
            name, email, phone, localaddress, dob, 
            city, state, gender, patientDR, profilePicture, allergy 
        } = data;

        // 4. Validate Fields
        if (!name || !email || !phone || !localaddress || !dob || !city || !state || !gender || !patientDR) {
            return NextResponse.json(
                { message: "All fields are required" },
                { status: 400 }
            );
        }

        // 5. Find Hospital & Populate Customers
        // We populate customers to check if this email is already registered here
        const hospital = await HospitalData.findOne({ HospCode }).populate('customers');

        if (!hospital) {
            return NextResponse.json(
                { message: "Hospital not found" },
                { status: 404 }
            );
        }

        // 6. Check for Duplicates
        // Use optional chaining (?.) in case a customer document is null/malformed
        const existingCustomer = hospital.customers.find(
            (cust) => cust?.email?.toLowerCase() === email.toLowerCase()
        );
        
        if (existingCustomer) {
            return NextResponse.json(
                { error: "Patient already registered" }, 
                { status: 409 }
            );
        }

        // 7. Create New Customer
        const newCustomer = new Customers({
            name,
            email,
            phone,
            localaddress,
            dob,
            city,
            state,
            allergy,
            gender,
            appointmentStatus: "Not Approved",
            patientDR,
            profilePicture
        });

        const savedCustomer = await newCustomer.save();

        // 8. Link to Hospital
        hospital.customers.push(savedCustomer._id);
        await hospital.save();

        return NextResponse.json(
            { data: savedCustomer, message: "Form submitted successfully" },
            { status: 201 }
        );

    } catch (error) {
        console.error("Error submitting customer form:", error);
        return NextResponse.json(
            { error: `Failed to submit the form: ${error.message}` },
            { status: 500 }
        );
    }
}