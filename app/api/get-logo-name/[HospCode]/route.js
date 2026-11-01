// app/api/get-logo-name/[HospCode]/route.js

import { connectdb } from '@/database/db';
import { Hospitals } from '@/models/HospForm';
import { NextResponse } from 'next/server';
import { getCache, getOrSetCache } from '@/lib/redis';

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

        // 1. Check if the full hospital document is already cached in Redis
        const cachedFullHospital = await getCache(`hospital:${normalizedCode}`);
        if (cachedFullHospital) {
            return NextResponse.json({
                Hospitalname: cachedFullHospital.Hospitalname,
                logo: cachedFullHospital.logo
            }, { status: 200 });
        }

        // 2. Otherwise check or set the specific logo-name cache
        const cacheKey = `hospital:logo:${normalizedCode}`;
        const hospital = await getOrSetCache(cacheKey, 86400, async () => {
            await connectdb();
            return await Hospitals.findOne({
                HospCode: { $regex: new RegExp(`^${normalizedCode}$`, 'i') }
            }).select('Hospitalname logo').lean();
        });

        if (!hospital) {
            return NextResponse.json(
                { message: `No hospital found with HospCode: ${HospCode}.` },
                { status: 404 }
            );
        }

        return NextResponse.json(hospital, {
            status: 200,
        });

    } catch (error) {
        console.error(`Error fetching hospital logo/name:`, error);
        return NextResponse.json(
            { error: "Failed to fetch hospital data due to an internal server error." },
            { status: 500 }
        );
    }
}