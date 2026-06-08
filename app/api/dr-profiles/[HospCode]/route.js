import { NextResponse } from 'next/server';
import { connectdb } from '@/database/db';
import Doctor from '@/models/doctors';
import HospitalData from '@/models/HospitalData';
import { Hospitals } from '@/models/HospForm';
import { withAuth } from '@/app/lib/authMiddleware';
import { TIER_LIMITS } from '@/app/lib/subscriptionConfig';

// Helper function to handle errors
function handleError(error) {
    console.error('API Error:', error);
    // Handle duplicate key error specifically for email
    if (error.code === 11000 && error.keyPattern?.email) {
        return NextResponse.json(
            { success: false, message: 'A doctor with this email already exists' },
            { status: 409 } // 409 Conflict
        );
    }
    return NextResponse.json(
        { success: false, message: 'An internal server error occurred' },
        { status: 500 }
    );
}

// POST /api/doctors/[HospCode] - Create a new doctor and link to hospital
export async function POST(request, context) {
    // Wrap the handler with withAuth to ensure only admins can add doctors
    return withAuth(async (req, { params }) => {
        const { HospCode } = params;

        try {
            await connectdb(); // Ensure DB is connected

            const data = await req.json();
            const { 
                name, 
                email, 
                phone, 
                specialization, 
                experience, 
                qualification, 
                fee,
                availability, 
                profilePicture, 
                signature 
            } = data;

            if (!name || !email || !phone || !specialization || !experience || !qualification || !fee || !availability || !profilePicture || !signature) {
                return NextResponse.json(
                    { success: false, message: 'All fields, including fee, profile picture and signature, are required' },
                    { status: 400 }
                );
            }

            // Validate availability structure
            if (!availability.days?.length || !availability.timeSlots?.length) {
                return NextResponse.json(
                    { success: false, message: 'Availability days and time slots are required' },
                    { status: 400 }
                );
            }

            // Find the hospital data and populate the doctors list
            const hospitalData = await HospitalData.findOne({ HospCode }).populate('doctors');
            if (!hospitalData) {
                return NextResponse.json(
                    { success: false, message: 'No hospital found with this HospCode' },
                    { status: 404 }
                );
            }

            // --- Tier Limit Enforcement ---
            const hospitalForm = await Hospitals.findOne({ HospCode });
            if (!hospitalForm) {
                return NextResponse.json({ success: false, message: 'Hospital details not found' }, { status: 404 });
            }

            const currentTier = hospitalForm.tier || 'tier1';
            const maxDoctorsAllowed = TIER_LIMITS[currentTier].maxDoctors;
            
            if (hospitalData.doctors.length >= maxDoctorsAllowed) {
                return NextResponse.json(
                    { success: false, message: `Tier limit reached. ${currentTier} allows a maximum of ${maxDoctorsAllowed} doctors. Please upgrade your subscription to add more.` },
                    { status: 403 }
                );
            }
            // --- End Tier Enforcement ---

            // Check if a doctor with the same email already exists in this hospital's list
            const doctorAlreadyExists = hospitalData.doctors.some(
                (doc) => doc.email === email
            );

            if (doctorAlreadyExists) {
                return NextResponse.json(
                    { success: false, message: 'A doctor with this email is already registered at this hospital.' },
                    { status: 409 } // 409 Conflict
                );
            }

            // Create new doctor document
            const doctor = new Doctor({ ...data, HospCode: HospCode });
            const savedDoctor = await doctor.save();

            // Link the new doctor to the hospital
            hospitalData.doctors.push(savedDoctor._id);
            await hospitalData.save();

            return NextResponse.json(
                { success: true, data: savedDoctor, message: 'Doctor added successfully and linked to hospital' },
                { status: 201 }
            );

        } catch (error) {
            return handleError(error);
        }
    }, {
        // Authorization options: Only allow users with the 'admin' role
        allowedRoles: ['admin']
    })(request, context);
}
