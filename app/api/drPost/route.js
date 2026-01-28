import { Doctor_Auth } from '@/models/Doctor'; // Adjust the path based on your project structure
import { connectdb } from '@/database/db'; // Adjust the path based on your project structure
import { NextResponse } from 'next/server';
import { withAuth } from '@/app/lib/authMiddleware'; // Import the withAuth middleware

// Define POST method handler
export async function POST(req, { params }) {
    // Wrap the original handler with withAuth middleware
    return withAuth(async (req, { params, session }) => {
        // This code block will only execute if the user is authenticated and has the 'admin' role.

        // connectdb() is already handled by withAuth, but can be added here for clarity if needed for specific operations
        // await connectdb(); 

        try {
            const { name, email } = await req.json(); // Parse the JSON body

            // Validate required fields
            if (!name || !email) {
                return new NextResponse(
                    JSON.stringify({
                        status: 'error',
                        message: 'Name and email are required.',
                    }),
                    { status: 400 }
                );
            }

            // Create a new Doctor document
            // Note: If doctors need to be associated with a specific hospital (via HospCode),
            // you would need to pass that HospCode in the request body or derive it from the session
            // (e.g., const hospCode = session.user.hospCode;).
            // Then, you'd link the new Doctor to the HospitalData document.
            // For now, based on your original API, it just creates a Doctor_Auth directly.
            const newDoctor = new Doctor_Auth({ name, email });
            const savedDoctor = await newDoctor.save();

            return new NextResponse(
                JSON.stringify({
                    status: 'success',
                    message: 'Doctor created successfully',
                    data: savedDoctor,
                }),
                { status: 201 }
            );
        } catch (error) {
            console.error('Error creating doctor:', error); // More specific error logging
            return new NextResponse(
                JSON.stringify({
                    status: 'error',
                    message: 'Internal server error',
                    error: error.message,
                }),
                { status: 500 }
            );
        }
    }, {
        // --- Authorization Options for THIS SPECIFIC ROUTE ---
        allowedRoles: ['admin'] // <--- ONLY 'admin' role is allowed to access this API route
    })(req, { params }); // Pass the original request and params to the wrapped function
}
