// app/api/hospitals/[HospCode]/route.js

import { connectdb } from '@/database/db';
import { Hospitals } from '@/models/HospForm'; // Ensure this path is correct for your Hospitals model
import { NextResponse } from 'next/server';

export async function GET(req, { params }) {
    try {
        await connectdb(); // Connect to the database

        const { HospCode } = await params; // This correctly accesses the dynamic route segment (e.g., from /api/hospitals/HOSP-ABCDE-1234)

        if (!HospCode) {
            return NextResponse.json(
                { message: "HospCode is required in the URL path." },
                { status: 400 }
            );
        }

        // Find the hospital document by HospCode
        // Mongoose will automatically return the document with the updated schema structure
        // (i.e., landingPage.images.landingImage will be an object, and services, achievements, testimonials
        // will be arrays of objects, each containing an 'image' object and 'text' field,
        // as defined in your HospForm.js schema).
        const hospital = await Hospitals.findOne({ HospCode });

        if (!hospital) {
            return NextResponse.json(
                { message: `No hospital found with HospCode: ${HospCode}.` },
                { status: 404 }
            );
        }

        // Return the found hospital data
        return NextResponse.json(hospital, {
            status: 200,
        });

    } catch (error) {
        console.error(`Error fetching hospital by HospCode (${params.HospCode}):`, error);
        return NextResponse.json(
            { error: "Failed to fetch hospital data due to an internal server error." },
            { status: 500 }
        );
    }
}