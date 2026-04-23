// app/api/hospitals/nearby/route.js
import { NextResponse } from 'next/server';
import { connectdb } from '@/database/db';
import { Hospitals } from '@/models/HospForm';

export const dynamic = 'force-dynamic';


export async function GET(req) {
    console.log('📍 /api/hospitals/nearby called');
    
    try {
        await connectdb();


        const { searchParams } = new URL(req.url);
        const latitude = parseFloat(searchParams.get('latitude'));
        const longitude = parseFloat(searchParams.get('longitude'));
        const radius = parseFloat(searchParams.get('radius')) || 5;
        const limit = Math.min(parseInt(searchParams.get('limit')) || 10, 50);


        if (!latitude || !longitude || isNaN(latitude) || isNaN(longitude)) {
            return NextResponse.json({
                success: false,
                message: 'Valid latitude and longitude are required'
            }, { status: 400 });
        }


        console.log(`🔍 Searching within ${radius}km of (${latitude}, ${longitude})`);


        const maxDistance = radius * 1000;


        const hospitals = await Hospitals.aggregate([
            {
                $geoNear: {
                    near: {
                        type: 'Point',
                        coordinates: [longitude, latitude]
                    },
                    distanceField: 'distance',
                    maxDistance: maxDistance,
                    spherical: true,
                    distanceMultiplier: 0.001
                }
            },
            { $limit: limit }
        ]);


        console.log(`✅ Found ${hospitals.length} nearby hospitals`);


        return NextResponse.json({
            success: true,
            count: hospitals.length,
            data: hospitals,
            searchLocation: { latitude, longitude, radius: `${radius}km` }
        });


    } catch (error) {
        console.error('❌ Error:', error.message);
        return NextResponse.json({
            success: false,
            message: 'Failed to fetch nearby hospitals',
            error: error.message
        }, { status: 500 });
    }
}
