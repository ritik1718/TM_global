// app/api/hospitals/stats/route.js
import { NextResponse } from 'next/server';
import { connectdb } from '@/database/db';
import { Hospitals } from '@/models/HospForm';
import { getOrSetCache } from '@/lib/redis';

export async function GET() {
    console.log('📍 /api/hospitals/stats called');
    
    try {
        const cacheKey = 'hospitals:stats:overview';

        // Cache stats in Redis for 2 hours (7200 seconds)
        const statsData = await getOrSetCache(cacheKey, 7200, async () => {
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

            return {
                overview: stats[0] || { 
                    total: 0, 
                    government: 0, 
                    private: 0, 
                    trust: 0, 
                    withLocation: 0 
                },
                topCities: byCity,
                topStates: byState
            };
        });

        console.log('✅ Statistics fetched (Redis or DB)');

        return NextResponse.json({
            success: true,
            data: statsData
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

