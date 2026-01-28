// app/api/hospitals/pincode/[pincode]/route.js
import { NextResponse } from 'next/server';
import { connectdb } from '@/database/db';
import { Hospitals } from '@/models/HospForm';

export async function GET(req, { params }) {
    console.log('📍 /api/hospitals/pincode/[pincode] called');
    
    try {
        await connectdb();

        const { pincode } = await params;
        console.log('🔍 Searching for pincode:', pincode);

        if (!pincode) {
            return NextResponse.json({
                success: false,
                message: 'Pincode is required'
            }, { status: 400 });
        }

        const { searchParams } = new URL(req.url);
        const limit = Math.min(parseInt(searchParams.get('limit')) || 20, 100);
        const page = parseInt(searchParams.get('page')) || 1;

        const totalCount = await Hospitals.countDocuments({ pinCode: pincode });
        
        const hospitals = await Hospitals.find({ pinCode: pincode })
            .select('-__v')
            .limit(limit)
            .skip((page - 1) * limit)
            .sort({ Hospitalname: 1 })
            .lean();

        console.log(`✅ Found ${hospitals.length} hospitals in ${pincode}`);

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
            pincode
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
