import { connectdb } from '@/database/db';
import { Customers } from '@/models/Customers';
import HospitalData from '@/models/HospitalData';
import { NextResponse } from 'next/server';

// POST: Add a new PatientDate for a customer by their unique ID
export async function POST(req, { params }) {
    try {
        await connectdb(); // Ensure DB is connected

        // --- NEXT.JS 15 FIX: Await params first ---
        const { HospCode, PatientEmail } = await params;
        
        const { PatientDate } = await req.json();

        if (!PatientDate) {
            return NextResponse.json({ message: "Date is required" }, { status: 400 });
        }

        // Find the hospital and its associated customers
        const hospital = await HospitalData.findOne({ HospCode: HospCode }).populate('customers');
        if (!hospital) {
            return NextResponse.json({ message: "Hospital not found" }, { status: 404 });
        }

        // Find the specific customer within that hospital's list
        const customer = hospital.customers.find(cust => cust.email === PatientEmail);
        if (!customer) {
            return NextResponse.json({ message: "Customer not found in this hospital" }, { status: 404 });
        }

        // Check if the patient already has 2 suggested dates
        if (customer.PatientDate && customer.PatientDate.length >= 2) {
            return NextResponse.json({ message: "You can only suggest up to 2 dates" }, { status: 400 });
        }

        // Update the customer using their unique _id
        await Customers.updateOne(
            { _id: customer._id }, 
            { $push: { PatientDate: new Date(PatientDate) } } 
        );

        return NextResponse.json({ message: "Date added successfully" }, { status: 200 });

    } catch (error) {
        console.error("Error updating date:", error);
        return NextResponse.json({ message: "An error occurred while updating the date" }, { status: 500 });
    }
}

// DELETE: Clear all PatientDate entries for a customer by their unique ID
export async function DELETE(req, { params }) {
    try {
        await connectdb(); // Ensure DB is connected

        // --- NEXT.JS 15 FIX: Await params first ---
        const { HospCode, PatientEmail } = await params;

        // Find the hospital and its customers
        const hospital = await HospitalData.findOne({ HospCode: HospCode }).populate('customers');
        if (!hospital) {
            return NextResponse.json({ message: "Hospital not found" }, { status: 404 });
        }

        // Find the specific customer in the list
        const customer = hospital.customers.find(cust => cust.email === PatientEmail);
        if (!customer) {
            return NextResponse.json({ message: "Customer not found in this hospital" }, { status: 404 });
        }

        // Clear the array using the customer's unique _id
        await Customers.updateOne(
            { _id: customer._id }, 
            { $set: { PatientDate: [] } } 
        );

        return NextResponse.json({ message: "All patient dates cleared" }, { status: 200 });

    } catch (error) {
        console.error("Error deleting dates:", error);
        return NextResponse.json({ message: "An error occurred while deleting the dates" }, { status: 500 });
    }
}