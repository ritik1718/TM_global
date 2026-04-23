// app/api/get-prescription/[HospCode]/route.js
import { Prescription } from '@/models/Prescription';
import { NextResponse } from 'next/server';
import { connectdb } from '@/database/db';
import HospitalData from '@/models/HospitalData';
import { withAuth } from '@/app/lib/authMiddleware';

export const GET = withAuth(async (req, context) => {
  try {
    await connectdb();

    // --- NEXT.JS 15 FIX: Await params first ---
    const { HospCode } = await context.params;

    if (!HospCode) {
        return NextResponse.json({ msg: 'HospCode parameter is required.' }, { status: 400 });
    }

    // Find hospital by HospCode and populate the full prescription document(s).
    // .populate() is the key step that retrieves all 500+ fields from the linked Prescription document.
    const hospital = await HospitalData.findOne({ HospCode }).populate('prescriptions');

    if (!hospital) {
      return NextResponse.json(
        { msg: 'Hospital not found' },
        { status: 404 }
      );
    }

    // If the hospital exists but has no prescription linked yet, return an empty array.
    // The frontend is set up to handle this by showing a new, empty form.
    if (!hospital.prescriptions || hospital.prescriptions.length === 0) {
      return NextResponse.json([], { status: 200 });
    }

    // If a prescription is found, return it. The data will be in an array.
    return NextResponse.json(hospital.prescriptions, { status: 200 });

  } catch (error) {
    console.error('Error fetching prescriptions:', error.message);
    return NextResponse.json(
      {
        msg: 'Error retrieving prescriptions',
        details: error.message,
      },
      { status: 500 }
    );
  }
}, { allowedRoles: ['admin', 'doctor', 'patient'] });