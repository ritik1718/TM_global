import { connectdb } from '@/database/db';
import HospitalData from '@/models/HospitalData';
import { NextResponse } from 'next/server';
import { withAuth } from '@/app/lib/authMiddleware';

const handler = async (req) => {
    try {
        await connectdb();
        const body = await req.json();
        const { HospCode, customerIdToRemove } = body;

        if (!HospCode || !customerIdToRemove) {
            return NextResponse.json(
                { message: "HospCode and customerIdToRemove are required" },
                { status: 400 }
            );
        }

        const hospital = await HospitalData.findOne({ HospCode });
        if (!hospital) {
            return NextResponse.json({ message: "Hospital not found" }, { status: 404 });
        }

        await HospitalData.updateOne(
            { _id: hospital._id },
            { $pull: { customers: customerIdToRemove } }
        );

        return NextResponse.json({ message: "Customer removed from HospitalData successfully" }, { status: 200 });

    } catch (error) {
        console.error("Error editing hospital data:", error);
        return NextResponse.json(
            { message: "Internal Server Error" },
            { status: 500 }
        );
    }
};

export const POST = withAuth(handler, {
    allowedRoles: ['admin', 'doctor', 'receptionist']
});
