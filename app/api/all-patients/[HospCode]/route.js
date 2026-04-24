import { connectdb } from '@/database/db'; 
import HospitalData from '@/models/HospitalData'; 
import { NextResponse } from 'next/server';
import { withAuth } from '@/app/lib/authMiddleware'; // Assuming this is your middleware path

/**
 * Handles GET requests to fetch ALL customer data via HospitalData population.
 */
const handler = async (req, context) => {
  try {
    await connectdb();

    const { HospCode } = await context.params;

    if (!HospCode) {
      return NextResponse.json({ msg: 'HospCode is required' }, { status: 400 });
    }

    // Stick to your original logic: Find Hospital then Populate Customers
    const hospitalData = await HospitalData.findOne({ HospCode }).populate('customers');

    if (!hospitalData) {
      return NextResponse.json({ msg: 'No hospital found' }, { status: 404 });
    }

    if (!hospitalData.customers || hospitalData.customers.length === 0) {
      return NextResponse.json({ msg: 'No patients found', data: [] }, { status: 200 });
    }

    return NextResponse.json({
      success: true,
      data: hospitalData.customers,
      totalRecords: hospitalData.customers.length, 
    });

  } catch (error) {
    console.error('Error:', error.message);
    return NextResponse.json(
      { msg: 'Error fetching patients', details: error.message },
      { status: 500 }
    );
  }
}

// Apply the roles you requested
export const GET = withAuth(handler, {
    allowedRoles: ['admin', 'technician', 'receptionist','pharmacist']
});
