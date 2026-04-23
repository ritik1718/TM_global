// app/api/hospitals/all/route.js
import { NextResponse } from 'next/server';
import { connectdb } from '@/database/db';
import { Hospitals } from '@/models/HospForm';

export const dynamic = 'force-dynamic';

export async function GET(req) {
    console.log('📍 /api/hospitals/all called');
    
    try {
        await connectdb();
        
        const { searchParams } = new URL(req.url);
        const limit = Math.min(parseInt(searchParams.get('limit')) || 50, 100);
        const page = parseInt(searchParams.get('page')) || 1;

        const totalCount = await Hospitals.countDocuments({});
        
        const hospitals = await Hospitals.find({})
            .select('-__v')
            .limit(limit)
            .skip((page - 1) * limit)
            .sort({ createdAt: -1 })
            .lean();

        console.log(`✅ Fetched ${hospitals.length} hospitals`);

        return NextResponse.json({
            success: true,
            count: hospitals.length,
            data: hospitals,
            pagination: {
                total: totalCount,
                page,
                limit,
                pages: Math.ceil(totalCount / limit)
            }
        });

    } catch (error) {
        console.error('❌ Error:', error.message);
        return NextResponse.json({
            success: false,
            message: 'Failed to fetch hospitals',
            error: error.message
        }, { status: 500 });
    }
}
