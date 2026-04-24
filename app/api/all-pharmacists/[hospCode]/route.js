import { NextResponse } from 'next/server';
import { connectdb } from '@/database/db';
import Pharmacist from '@/models/pharmacist';
import { withAuth } from '@/app/lib/authMiddleware';

export const GET = withAuth(async (request, { params }) => {
  try {
    // 1. Next.js 15 FIX: Params is now a Promise
    const resolvedParams = await params;
    const { hospCode } = resolvedParams;

    if (!hospCode) {
      return NextResponse.json(
        { message: "Bad Request: 'hospCode' parameter is missing." },
        { status: 400 }
      );
    }

    // 4. Database Logic
    await connectdb();
    
    const pharmacists = await Pharmacist.find({ HospCode: hospCode });

    return NextResponse.json(pharmacists, { status: 200 });

  } catch (error) {
    console.error("Failed to fetch pharmacists:", error);
    return NextResponse.json(
      { message: "Internal Server Error", error: error.message },
      { status: 500 }
    );
  }
}, { allowedRoles: ['admin', 'doctor', 'receptionist'] });
