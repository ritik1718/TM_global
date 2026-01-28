// app/api/hospitals/city/[city]/route.js
import { NextResponse } from 'next/server';
import { connectdb } from '@/database/db';
import { Hospitals } from '@/models/HospForm';

export async function GET(req, { params }) {
    console.log('📍 /api/hospitals/city/[city] called');
    
    try {
        await connectdb();

        const { city } = await params;
        console.log('🔍 Searching for city:', city);

        if (!city) {
            return NextResponse.json({
                success: false,
                message: 'City is required'
            }, { status: 400 });
        }

        const { searchParams } = new URL(req.url);
        const limit = Math.min(parseInt(searchParams.get('limit')) || 20, 100);
        const page = parseInt(searchParams.get('page')) || 1;

        const query = { city: new RegExp(city, 'i') };
        const totalCount = await Hospitals.countDocuments(query);
        
        const hospitals = await Hospitals.find(query)
            .select('-__v')
            .limit(limit)
            .skip((page - 1) * limit)
            .sort({ Hospitalname: 1 })
            .lean();

        console.log(`✅ Found ${hospitals.length} hospitals in ${city}`);

        return NextResponse.json({
            success: true,
            count: hospitals.length,
            data: hospitals,
            pagination: {
                total: totalCount,
                page,
                limit,
                pages: Math.ceil(totalCount / limit)
            },
            city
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
