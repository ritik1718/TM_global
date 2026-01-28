import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth'; // CHANGED: standard import
import { authOptions } from '../../auth/[...nextauth]/route'; // See Note 2 below
import { connectdb } from '@/database/db';
import Technician from '@/models/technician';

export async function GET(request, { params }) {
  try {
    // 1. Next.js 15 FIX: Params is now a Promise
    // You must await params before destructuring in newer Next.js versions
    const resolvedParams = await params;
    const { hospCode } = resolvedParams;

    // 2. Authentication
    const session = await getServerSession(authOptions);

    if (!session) {
      return NextResponse.json(
        { message: "Unauthorized: Not logged in." },
        { status: 401 }
      );
    }

    // 3. Authorization
    if (session.user.role !== 'admin') {
      return NextResponse.json(
        { message: "Forbidden: Access is restricted to administrators only." },
        { status: 403 }
      );
    }

    if (!hospCode) {
      return NextResponse.json(
        { message: "Bad Request: 'hospCode' parameter is missing." },
        { status: 400 }
      );
    }

    // 4. Database Logic
    await connectdb();
    
    // NOTE: Ensure your MongoDB Schema uses 'HospCode' (exact casing matches)
    const technicians = await Technician.find({ HospCode: hospCode });

    return NextResponse.json(technicians, { status: 200 });

  } catch (error) {
    console.error("Failed to fetch technicians:", error);
    return NextResponse.json(
      { message: "Internal Server Error", error: error.message },
      { status: 500 }
    );
  }
}