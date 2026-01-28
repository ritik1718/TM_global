import { NextResponse } from 'next/server';
import { connectdb } from '@/database/db';
import Receptionist from '@/models/receptionist';
import HospitalData from '@/models/HospitalData';
import { withAuth } from '@/app/lib/authMiddleware';

// Helper function
function handleError(error) {
    console.error('API Error:', error);
    return NextResponse.json(
        { success: false, message: 'An internal server error occurred' },
        { status: 500 }
    );
}

// ---------------------------------------------
// GET /api/receptionists/profile/[id]
// Get a single receptionist's profile by ID
// ---------------------------------------------
export async function GET(request, context) {
    return withAuth(async (req, { params }) => {
        const { id } = params; // Extract ID from route params

        try {
            await connectdb();
            
            // --- UPDATED QUERY (Use findById) ---
            const receptionist = await Receptionist.findById(id);

            if (!receptionist) {
                return NextResponse.json(
                    { success: false, message: 'Receptionist not found' },
                    { status: 404 }
                );
            }

            return NextResponse.json(
                { success: true, data: receptionist },
                { status: 200 }
            );

        } catch (error) {
            return handleError(error);
        }
    }, {
        allowedRoles: ['admin']
    })(request, context);
}

// ---------------------------------------------
// PUT /api/receptionists/profile/[id]
// Update a single receptionist's profile by ID
// ---------------------------------------------
export async function PUT(request, context) {
    return withAuth(async (req, { params }) => {
        const { id } = params; // Extract ID from route params

        try {
            await connectdb();
            const data = await req.json();

            // Prevent changing critical unique identifiers
            delete data.HospCode;
            delete data.employeeId;
            delete data.email; // Usually safer to not allow email changes here without verification
            delete data._id;   // Ensure the ID itself isn't being modified

            // --- UPDATED QUERY (Use findByIdAndUpdate) ---
            const updatedReceptionist = await Receptionist.findByIdAndUpdate(
                id,
                data,
                { new: true, runValidators: true } // Return the updated doc
            );

            if (!updatedReceptionist) {
                return NextResponse.json(
                    { success: false, message: 'Receptionist not found' },
                    { status: 404 }
                );
            }

            return NextResponse.json(
                { success: true, data: updatedReceptionist, message: 'Profile updated successfully' },
                { status: 200 }
            );

        } catch (error) {
            return handleError(error);
        }
    }, {
        allowedRoles: ['admin']
    })(request, context);
}

// ---------------------------------------------
// DELETE /api/receptionists/profile/[id]
// Delete a receptionist by ID
// ---------------------------------------------
export async function DELETE(request, context) {
    return withAuth(async (req, { params }) => {
        const { id } = params; // Extract ID from route params

        try {
            await connectdb();
            
            // 1. Delete the receptionist document
            // --- UPDATED QUERY (Use findByIdAndDelete) ---
            const deletedReceptionist = await Receptionist.findByIdAndDelete(id);

            if (!deletedReceptionist) {
                return NextResponse.json(
                    { success: false, message: 'Receptionist not found' },
                    { status: 404 }
                );
            }

            // 2. Remove the receptionist's ID from the HospitalData array
            await HospitalData.updateMany(
                { HospCode: deletedReceptionist.HospCode },
                { $pull: { receptionists: deletedReceptionist._id } }
            );

            return NextResponse.json(
                { success: true, message: 'Receptionist deleted successfully' },
                { status: 200 }
            );

        } catch (error) {
            return handleError(error);
        }
    }, {
        allowedRoles: ['admin']
    })(request, context);
}