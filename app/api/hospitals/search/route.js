// app/api/hospitals/search/route.js
import { NextResponse } from 'next/server';
import { connectdb } from '@/database/db';
import { Hospitals } from '@/models/HospForm';
import { getOrSetCache } from '@/lib/redis';

export const dynamic = 'force-dynamic';

export async function GET(req) {
    console.log('📍 /api/hospitals/search called');
    
    try {
        const { searchParams } = new URL(req.url);
        const query = searchParams.get('q');
        const limit = Math.min(parseInt(searchParams.get('limit')) || 10, 50);

        if (!query || query.trim().length < 2) {
            return NextResponse.json({
                success: false,
                message: 'Search query must be at least 2 characters'
            }, { status: 400 });
        }

        const cleanQuery = query.toLowerCase().trim();
        const cacheKey = `hospitals:search:${cleanQuery}:${limit}`;

        // Cache search autocomplete in Redis for 30 minutes (1800s)
        const hospitals = await getOrSetCache(cacheKey, 1800, async () => {
            await connectdb();
            console.log('🔍 Searching DB for:', cleanQuery);

            return await Hospitals.find({
                Hospitalname: { $regex: cleanQuery, $options: 'i' }
            })
            .select('Hospitalname HospCode city state pinCode HospType logo email phone localaddress latitude longitude')
            .limit(limit)
            .lean();
        });

        console.log(`✅ Found ${hospitals?.length || 0} hospitals (Redis or DB)`);

        return NextResponse.json({
            success: true,
            count: hospitals?.length || 0,
            data: hospitals || []
        });

    } catch (error) {
        console.error('❌ Error:', error.message);
        return NextResponse.json({
            success: false,
            message: 'Failed to search hospitals',
            error: error.message
        }, { status: 500 });
    }
}

