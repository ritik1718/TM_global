import { NextResponse } from 'next/server';
import { connectdb } from '@/database/db';
import Receptionist from '@/models/receptionist';
import HospitalData from '@/models/HospitalData';
import { Hospitals } from '@/models/HospForm';
import { TIER_LIMITS } from '@/app/lib/subscriptionConfig';
import { withAuth } from '@/app/lib/authMiddleware';

// Helper function to handle errors
function handleError(error) {
    console.error('API Error:', error);
    if (error.code === 11000) {
        if (error.keyPattern?.email) {
            return NextResponse.json(
                { success: false, message: 'A receptionist with this email already exists' },
                { status: 409 }
            );
        }
    }
    return NextResponse.json(
        { success: false, message: 'An internal server error occurred' },
        { status: 500 }
    );
}

// ---------------------------------------------
// POST Handler: Create Receptionist
// ---------------------------------------------
const createReceptionistHandler = async (req, { params }) => {
    const { HospCode } = params;

    try {
        await connectdb();
        const data = await req.json();

        // Taking ONLY the fields from your previous working receptionist code
        const {
            name, email, phone, department, jobTitle,
            experience, qualification, availability, profilePicture
        } = data;

        // 1. Validation Check (Experience === undefined allows 0)
        if (!name || !email || !phone || !department || !jobTitle || 
            experience === undefined || !qualification || !availability || !profilePicture) {
            return NextResponse.json(
                { success: false, message: 'All required fields must be filled' },
                { status: 400 }
            );
        }

        if (!availability.days?.length || !availability.timeSlots?.length) {
            return NextResponse.json(
                { success: false, message: 'Availability days and time slots are required' },
                { status: 400 }
            );
        }

        // 2. Find Hospital and Populate Receptionists (Technician Style Logic)
        // This ensures we check within this specific hospital context
        const hospitalData = await HospitalData.findOne({ HospCode }).populate('receptionists');
        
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
        const maxReceptionistsAllowed = TIER_LIMITS[currentTier].maxReceptionists;
        
        if (hospitalData.receptionists && hospitalData.receptionists.length >= maxReceptionistsAllowed) {
            return NextResponse.json(
                { success: false, message: `Tier limit reached. ${currentTier} allows a maximum of ${maxReceptionistsAllowed} receptionists. Please upgrade your subscription to add more.` },
                { status: 403 }
            );
        }
        // --- End Tier Enforcement ---

        // 3. Check for duplicates within this specific hospital data
        const receptionistAlreadyExists = hospitalData.receptionists.some(
            (recep) => recep && recep.email === email
        );

        if (receptionistAlreadyExists) {
            return NextResponse.json(
                { success: false, message: 'A receptionist with this email is already registered at this hospital.' },
                { status: 409 }
            );
        }

        // 4. Create New Receptionist
        const receptionist = new Receptionist({ ...data, HospCode });
        const savedReceptionist = await receptionist.save();

        // 5. Link to Hospital
        if (!Array.isArray(hospitalData.receptionists)) {
            hospitalData.receptionists = [];
        }

        hospitalData.receptionists.push(savedReceptionist._id);
        await hospitalData.save();

        return NextResponse.json(
            { success: true, data: savedReceptionist, message: 'Receptionist added successfully' },
            { status: 201 }
        );

    } catch (error) {
        return handleError(error);
    }
};

// ---------------------------------------------
// GET Handler: Fetch Receptionists
// ---------------------------------------------
const getReceptionistHandler = async (req, { params }) => {
    const { HospCode } = params;

    try {
        await connectdb();

        const hospitalData = await HospitalData.findOne({ HospCode });

        if (!hospitalData) {
            return NextResponse.json(
                { success: false, message: 'No hospital found with this HospCode' },
                { status: 404 }
            );
        }

        if (!hospitalData.receptionists || hospitalData.receptionists.length === 0) {
            return NextResponse.json(
                { success: true, data: [] },
                { status: 200 }
            );
        }

        // Populate details for the list
        await hospitalData.populate('receptionists');
        
        return NextResponse.json(
            { success: true, data: hospitalData.receptionists },
            { status: 200 }
        );

    } catch (error) {
        return handleError(error);
    }
};

// Export routes with Admin Authorization
export const POST = withAuth(createReceptionistHandler, { allowedRoles: ['admin'] });
export const GET = withAuth(getReceptionistHandler, { allowedRoles: ['admin'] });