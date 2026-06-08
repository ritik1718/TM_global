import { connectdb } from '@/database/db';
import { Customers } from '@/models/Customers'; // CHANGED: Default import (removed curly braces)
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
            city, state, gender, doctorId, profilePicture, allergy, formFilled,
            razorpayOrderId, razorpayPaymentId, feePaid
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
            ...(formFilled ? { formFilled } : {}),
            ...(razorpayOrderId ? { razorpayOrderId } : {}),
            ...(razorpayPaymentId ? { razorpayPaymentId } : {}),
            ...(feePaid !== undefined ? { feePaid } : {})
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
}, { allowedRoles: ['admin', 'doctor', 'receptionist', 'technician', 'guest'] });

export const PATCH = withAuth(async (req, context) => {
    try {
        await connectdb();
        const { HospCode } = await context.params;
        const data = await req.json();
        const { email, razorpayOrderId, razorpayPaymentId, feePaid, paymentStatus } = data;

        if (!email || !razorpayOrderId || !razorpayPaymentId || feePaid === undefined || !paymentStatus) {
            return NextResponse.json(
                { message: "Missing required payment fields" },
                { status: 400 }
            );
        }

        const hospital = await HospitalData.findOne({ HospCode }).populate("customers");
        if (!hospital) {
            return NextResponse.json({ message: "Hospital not found" }, { status: 404 });
        }

        // Make email search case-insensitive and trim
        const normalizedEmail = email.toLowerCase().trim();
        const customer = hospital.customers.find(cust => cust.email?.toLowerCase().trim() === normalizedEmail);
        if (!customer) {
            return NextResponse.json({ message: `Customer with email ${email} not found in this hospital` }, { status: 404 });
        }

        await Customers.updateOne(
            { _id: customer._id },
            { 
                razorpayOrderId, 
                razorpayPaymentId, 
                feePaid, 
                paymentStatus 
            }
        );

        return NextResponse.json(
            { message: "Payment status updated successfully", data: { paymentStatus } },
            { status: 200 }
        );

    } catch (error) {
        console.error("Error updating payment status:", error);
        return NextResponse.json(
            { message: "An error occurred while updating payment status", error: error.message },
            { status: 500 }
        );
    }
}, { allowedRoles: ['admin', 'doctor', 'receptionist', 'technician', 'guest', 'patient'], allowGuest: true });