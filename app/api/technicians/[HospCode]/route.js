import { NextResponse } from 'next/server';
import { connectdb } from '@/database/db';
import Technician from '@/models/technician';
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
                { success: false, message: 'A technician with this email already exists' },
                { status: 409 }
            );
        }
        if (error.keyPattern?.employeeId) {
            return NextResponse.json(
                { success: false, message: 'A technician with this Employee ID already exists' },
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
const createTechnicianHandler = async (req, { params }) => {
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
        if (!name || !email || !employeeId || !phone || !department || 
            !jobTitle || !experience || !qualification || !availability || 
            !profilePicture || !signature) {
            return NextResponse.json(
                { success: false, message: 'All fields are required' },
                { status: 400 }
            );
        }

        if (!availability.days?.length || !availability.timeSlots?.length) {
            return NextResponse.json(
                { success: false, message: 'Availability days and time slots are required' },
                { status: 400 }
            );
        }

        // 2. Find Hospital and Populate Technicians
        const hospitalData = await HospitalData.findOne({ HospCode }).populate('technicians');
        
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
        const maxTechniciansAllowed = TIER_LIMITS[currentTier].maxTechnicians;
        
        if (hospitalData.technicians.length >= maxTechniciansAllowed) {
            return NextResponse.json(
                { success: false, message: `Tier limit reached. ${currentTier} allows a maximum of ${maxTechniciansAllowed} technicians. Please upgrade your subscription to add more.` },
                { status: 403 }
            );
        }
        // --- End Tier Enforcement ---

        // 3. Check for duplicates within this specific hospital
        // Note: Added `tech &&` to prevent crashes if a technician reference is broken/null
        const technicianAlreadyExists = hospitalData.technicians.some(
            (tech) => tech && tech.email === email
        );

        if (technicianAlreadyExists) {
            return NextResponse.json(
                { success: false, message: 'A technician with this email is already registered at this hospital.' },
                { status: 409 }
            );
        }

        // 4. Create and Save Technician
        const technician = new Technician({ ...data, HospCode });
        const savedTechnician = await technician.save();

        // 5. Link to Hospital
        hospitalData.technicians.push(savedTechnician._id);
        await hospitalData.save();

        return NextResponse.json(
            { success: true, data: savedTechnician, message: 'Technician added successfully' },
            { status: 201 }
        );

    } catch (error) {
        return handleError(error);
    }
};

// Export the route wrapped with Authorization
// This ensures ONLY users with 'admin' role can access this POST endpoint
export const POST = withAuth(createTechnicianHandler, { allowedRoles: ['admin'] });