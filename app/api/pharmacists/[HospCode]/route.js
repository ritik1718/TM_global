import { NextResponse } from 'next/server';
import { connectdb } from '@/database/db';
import Pharmacist from '@/models/pharmacist';
import HospitalData from '@/models/HospitalData';
import { Hospitals } from '@/models/HospForm';
import { TIER_LIMITS } from '@/app/lib/subscriptionConfig';
import { withAuth } from '@/app/lib/authMiddleware';

// Helper function to handle errors
function handleError(error) {
    console.error('API Error:', error);
    
    // Handle duplicate key error (MongoDB code 11000)
    if (error.code === 11000) {
        if (error.keyPattern?.email) {
            return NextResponse.json(
                { success: false, message: 'A pharmacist with this email already exists' },
                { status: 409 }
            );
        }
        if (error.keyPattern?.employeeId) {
            return NextResponse.json(
                { success: false, message: 'A pharmacist with this Employee ID already exists' },
                { status: 409 }
            );
        }
    }
    return NextResponse.json(
        { success: false, message: 'An internal server error occurred' },
        { status: 500 }
    );
}

// Main Handler Function
const createPharmacistHandler = async (req, { params }) => {
    const { HospCode } = params;

    try {
        await connectdb();

        const data = await req.json();
        const { 
            name, email, employeeId, phone, department, 
            jobTitle, experience, qualification, availability, 
            profilePicture, signature 
        } = data;

        // 1. Validation Check
        if (!name || !email || !phone || !department || 
            !jobTitle || !experience || !qualification || !availability) {
            return NextResponse.json(
                { success: false, message: 'All required fields must be provided' },
                { status: 400 }
            );
        }

        if (!availability.days?.length || !availability.timeSlots?.length) {
            return NextResponse.json(
                { success: false, message: 'Availability days and time slots are required' },
                { status: 400 }
            );
        }

        // 2. Find Hospital and Populate Pharmacists
        const hospitalData = await HospitalData.findOne({ HospCode }).populate('pharmacists');
        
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
        const maxPharmacistsAllowed = TIER_LIMITS[currentTier].maxPharmacists;
        
        if (hospitalData.pharmacists && hospitalData.pharmacists.length >= maxPharmacistsAllowed) {
            return NextResponse.json(
                { success: false, message: `Tier limit reached. ${currentTier} allows a maximum of ${maxPharmacistsAllowed} pharmacists. Please upgrade your subscription to add more.` },
                { status: 403 }
            );
        }
        // --- End Tier Enforcement ---

        // 3. Check for duplicates within this specific hospital
        const pharmacistAlreadyExists = hospitalData.pharmacists.some(
            (pharm) => pharm && pharm.email === email
        );

        if (pharmacistAlreadyExists) {
            return NextResponse.json(
                { success: false, message: 'A pharmacist with this email is already registered at this hospital.' },
                { status: 409 }
            );
        }

        // 4. Create and Save Pharmacist
        const pharmacist = new Pharmacist({ ...data, HospCode });
        const savedPharmacist = await pharmacist.save();

        // 5. Link to Hospital
        hospitalData.pharmacists.push(savedPharmacist._id);
        await hospitalData.save();

        return NextResponse.json(
            { success: true, data: savedPharmacist, message: 'Pharmacist added successfully' },
            { status: 201 }
        );

    } catch (error) {
        return handleError(error);
    }
};

// Export the route wrapped with Authorization
export const POST = withAuth(createPharmacistHandler, { allowedRoles: ['admin'] });
