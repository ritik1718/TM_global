// app/api/hospitals/[HospCode]/route.js
// Get hospital by exact HospCode

import { NextResponse } from 'next/server';
import { connectdb } from '@/database/db';
import { Hospitals } from '@/models/HospForm';

export async function GET(req, { params }) {
    console.log('📍 /api/hospitals/[HospCode] called');

    try {
        await connectdb();

        const { HospCode } = params;

        if (!HospCode) {
            return NextResponse.json({
                success: false,
                message: 'Hospital code is required'
            }, { status: 400 });
        }

        console.log('🔍 Looking up HospCode:', HospCode);

        // Find hospital by exact HospCode (case-insensitive)
        const hospital = await Hospitals.findOne({
            HospCode: { $regex: new RegExp(`^${HospCode}$`, 'i') }
        })
            .select('Hospitalname HospCode city state pinCode HospType logo email phone localaddress latitude longitude location')
            .lean();

        if (!hospital) {
            console.log('❌ Hospital not found:', HospCode);
            return NextResponse.json({
                success: false,
                message: 'Hospital not found'
            }, { status: 404 });
        }

        console.log('✅ Found hospital:', hospital.Hospitalname);

        return NextResponse.json({
            success: true,
            data: hospital
        });

    } catch (error) {
        console.error('❌ Error:', error.message);
        return NextResponse.json({
            success: false,
            message: 'Failed to find hospital',
            error: error.message
        }, { status: 500 });
    }
}
