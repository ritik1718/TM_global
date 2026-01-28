// app/api/hospitals/[HospCode]/route.js

import { connectdb } from '@/database/db';
import { Hospitals } from '@/models/HospForm'; // Ensure this path is correct for your Hospitals model
import { NextResponse } from 'next/server';

export async function GET(req, { params }) {
    try {
        await connectdb(); // Connect to the database

        // --- NEXT.JS 15 FIX: Await params first ---
        const { HospCode } = await params;

        if (!HospCode) {
            return NextResponse.json(
                { message: "HospCode is required in the URL path." },
                { status: 400 }
            );
        }

        // Find the hospital document by HospCode and select only the 'Hospitalname' and 'logo' fields.
        const hospital = await Hospitals.findOne({ HospCode }).select('Hospitalname logo');

        if (!hospital) {
            return NextResponse.json(
                { message: `No hospital found with HospCode: ${HospCode}.` },
                { status: 404 }
            );
        }

        // Return the limited hospital data (only name and logo)
        return NextResponse.json(hospital, {
            status: 200,
        });

    } catch (error) {
        console.error(`Error fetching hospital data:`, error);
        return NextResponse.json(
            { error: "Failed to fetch hospital data due to an internal server error." },
            { status: 500 }
        );
    }
}