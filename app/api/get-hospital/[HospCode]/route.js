// app/api/hospitals/[HospCode]/route.js

import { connectdb } from '@/database/db';
import { Hospitals } from '@/models/HospForm';
import { NextResponse } from 'next/server';
import { getOrSetCache } from '@/lib/redis';

export async function GET(req, { params }) {
    try {
        const { HospCode } = await params;

        if (!HospCode) {
            return NextResponse.json(
                { message: "HospCode is required in the URL path." },
                { status: 400 }
            );
        }

        const normalizedCode = HospCode.toUpperCase().trim();
        const cacheKey = `hospital:${normalizedCode}`;

        // 1. Try Redis cache first (TTL: 24 hours = 86400s)
        // If cache miss, runs the fallback function to fetch from MongoDB and stores in Redis
        const hospital = await getOrSetCache(cacheKey, 86400, async () => {
            await connectdb();
            return await Hospitals.findOne({
                HospCode: { $regex: new RegExp(`^${normalizedCode}$`, 'i') }
            }).lean();
        });

        if (!hospital) {
            return NextResponse.json(
                { message: `No hospital found with HospCode: ${HospCode}.` },
                { status: 404 }
            );
        }

        // Return hospital data (from Redis or MongoDB)
        return NextResponse.json(hospital, {
            status: 200,
        });

    } catch (error) {
        console.error(`Error fetching hospital by HospCode:`, error);
        return NextResponse.json(
            { error: "Failed to fetch hospital data due to an internal server error." },
            { status: 500 }
        );
    }
}