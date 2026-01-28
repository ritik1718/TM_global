// app/api/hospitals/stats/route.js
import { NextResponse } from 'next/server';
import { connectdb } from '@/database/db';
import { Hospitals } from '@/models/HospForm';

export async function GET() {
    console.log('📍 /api/hospitals/stats called');
    
    try {
        await connectdb();

        const stats = await Hospitals.aggregate([
            {
                $group: {
                    _id: null,
                    total: { $sum: 1 },
                    government: {
                        $sum: { $cond: [{ $eq: ['$HospType', 'Government'] }, 1, 0] }
                    },
                    private: {
                        $sum: { $cond: [{ $eq: ['$HospType', 'Private'] }, 1, 0] }
                    },
                    trust: {
                        $sum: { $cond: [{ $eq: ['$HospType', 'Trust'] }, 1, 0] }
                    },
                    withLocation: {
                        $sum: { $cond: [{ $ne: ['$latitude', null] }, 1, 0] }
                    }
                }
            }
        ]);

        const byCity = await Hospitals.aggregate([
            { $group: { _id: '$city', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 10 }
        ]);

        const byState = await Hospitals.aggregate([
            { $group: { _id: '$state', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 10 }
        ]);

        console.log('✅ Statistics fetched');

        return NextResponse.json({
            success: true,
            data: {
                overview: stats[0] || { 
                    total: 0, 
                    government: 0, 
                    private: 0, 
                    trust: 0, 
                    withLocation: 0 
                },
                topCities: byCity,
                topStates: byState
            }
        });

    } catch (error) {
        console.error('❌ Error:', error.message);
        return NextResponse.json({
            success: false,
            message: 'Failed to fetch statistics',
            error: error.message
        }, { status: 500 });
    }
}
