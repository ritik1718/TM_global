import { connectdb } from '@/database/db';
import {Customers} from '@/models/Customers'; // CHANGED: Default import (removed curly braces)
import HospitalData from '@/models/HospitalData';
import Doctor from '@/models/doctors';
import { NextResponse } from 'next/server';
import { Hospitals } from '@/models/HospForm';
import { TIER_LIMITS } from '@/app/lib/subscriptionConfig';
import { withAuth } from '@/app/lib/authMiddleware';

export const POST = withAuth(async (req, context) => {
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
            city, state, gender, doctorId, profilePicture, allergy, formFilled 
        } = data;

        // 4. Validate Fields
        if (!name || !email || !phone || !localaddress || !dob || !city || !state || !gender || !doctorId) {
            return NextResponse.json(
                { message: "All fields are required" },
                { status: 400 }
            );
        }

        // 5. Find Hospital
        const hospital = await HospitalData.findOne({ HospCode });

        if (!hospital) {
            return NextResponse.json(
                { message: "Hospital not found" },
                { status: 404 }
            );
        }

        // 5b. Check for existing customer with same email in this hospital
const existingCustomer = await Customers.findOne({ email, _id: { $in: hospital.customers } });
if (existingCustomer) {
    return NextResponse.json(
        { error: "Appointment already registered in this hospital. Please wait for closing before re-registering." },
        { status: 409 }
    );
}

// --- Tier Limit Enforcement ---
        const hospitalForm = await Hospitals.findOne({ HospCode });
        if (!hospitalForm) {
            return NextResponse.json({ message: 'Hospital details not found' }, { status: 404 });
        }

        const currentTier = hospitalForm.tier || 'tier1';
        const maxCustomersAllowed = TIER_LIMITS[currentTier].maxCustomers;
        
        if (hospital.customers.length >= maxCustomersAllowed) {
            return NextResponse.json(
                { message: `Tier limit reached. ${currentTier} allows a maximum of ${maxCustomersAllowed} patients. Please wait for the hospital to upgrade.` },
                { status: 403 }
            );
        }
        // --- End Tier Enforcement ---

        // 6. Create New Customer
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
            profilePicture,
            doctors: [doctorId],
            ...(formFilled ? { formFilled } : {})
        });

        const savedCustomer = await newCustomer.save();

        // 7. Link to Hospital
        hospital.customers.push(savedCustomer._id);
        await hospital.save();

        // 8. Link to Doctor
        const doctorToUpdate = await Doctor.findById(doctorId);
        if (doctorToUpdate) {
            if (!doctorToUpdate.customers) {
                doctorToUpdate.customers = [];
            }
            doctorToUpdate.customers.push(savedCustomer._id);
            await doctorToUpdate.save();
        }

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
}, { allowedRoles: ['admin', 'doctor', 'receptionist', 'technician', 'guest', 'patient'] });