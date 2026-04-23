// app/api/hospitals/search/route.js
import { NextResponse } from 'next/server';
import { connectdb } from '@/database/db';
import { Hospitals } from '@/models/HospForm';

export const dynamic = 'force-dynamic';

export async function GET(req) {
    console.log('📍 /api/hospitals/search called');
    
    try {
        await connectdb();

        const { searchParams } = new URL(req.url);
        const query = searchParams.get('q');
        const limit = Math.min(parseInt(searchParams.get('limit')) || 10, 50);

        if (!query || query.length < 2) {
            return NextResponse.json({
                success: false,
                message: 'Search query must be at least 2 characters'
            }, { status: 400 });
        }

        console.log('🔍 Searching for:', query);

        const hospitals = await Hospitals.find({
            Hospitalname: { $regex: query, $options: 'i' }
        })
        .select('Hospitalname HospCode city state pinCode HospType logo email phone localaddress latitude longitude')
        .limit(limit)
        .lean();

        console.log(`✅ Found ${hospitals.length} hospitals`);

        return NextResponse.json({
            success: true,
            count: hospitals.length,
            data: hospitals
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
