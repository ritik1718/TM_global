import { NextResponse } from 'next/server';
import { connectdb } from '@/database/db';
import Pharmacist from '@/models/pharmacist';
import HospitalData from '@/models/HospitalData';
import { withAuth } from '@/app/lib/authMiddleware';

// --------------------------------------------------
// --- 1. GET (Fetch a Single Pharmacist) ---
// --------------------------------------------------
export const GET = withAuth(async (request, context) => {
  const { HospCode, pharmEmail } = await context.params;

  try {
    await connectdb();

    if (!HospCode || !pharmEmail) {
      return NextResponse.json(
        { success: false, message: 'Missing parameters' },
        { status: 400 }
      );
    }

    const hospital = await HospitalData.findOne({ HospCode }).populate('pharmacists');

    if (!hospital) {
      return NextResponse.json(
        { success: false, message: 'Hospital not found' },
        { status: 404 }
      );
    }

    const pharmacist = hospital.pharmacists.find(
      pharm => pharm.email.toLowerCase().trim() === pharmEmail.toLowerCase().trim()
    );

    if (!pharmacist) {
      return NextResponse.json(
        { success: false, message: 'Pharmacist not found in this hospital' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: pharmacist }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}, { allowedRoles: ['admin'] });

// --------------------------------------------------
// --- 2. PUT (Edit a Single Pharmacist) ---
// --------------------------------------------------
export const PUT = withAuth(async (request, context) => {
  const { HospCode, pharmEmail } = await context.params;

  try {
    await connectdb();

    const data = await request.json(); 
    
    const hospital = await HospitalData.findOne({ HospCode }).populate('pharmacists');

    if (!hospital) {
      return NextResponse.json(
        { success: false, message: 'Hospital not found' },
        { status: 404 }
      );
    }

    const pharmacist = hospital.pharmacists.find(pharm => pharm.email === pharmEmail);

    if (!pharmacist) {
      return NextResponse.json(
        { success: false, message: 'Pharmacist not found in this hospital' },
        { status: 404 }
      );
    }

    const updatedPharmacist = await Pharmacist.findOneAndUpdate(
      { _id: pharmacist._id },
      { $set: data },
      { new: true, runValidators: true }
    );

    if (!updatedPharmacist) {
      return NextResponse.json(
        { success: false, message: 'Failed to update pharmacist' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, data: updatedPharmacist, message: 'Pharmacist updated successfully' },
      { status: 200 }
    );

  } catch (error) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}, { allowedRoles: ['admin'] });

// --------------------------------------------------
// --- 3. DELETE (Delete a Single Pharmacist) ---
// --------------------------------------------------
export const DELETE = withAuth(async (request, context) => {
  const { HospCode, pharmEmail } = await context.params;

  try {
    await connectdb();

    if (!HospCode || !pharmEmail) {
      return NextResponse.json(
        { success: false, message: 'Missing parameters' },
        { status: 400 }
      );
    }

    const hospital = await HospitalData.findOne({ HospCode }).populate('pharmacists');

    if (!hospital) {
      return NextResponse.json(
        { success: false, message: 'Hospital not found' },
        { status: 404 }
      );
    }
    
    const pharmacist = hospital.pharmacists.find(
      pharm => pharm.email.toLowerCase().trim() === pharmEmail.toLowerCase().trim()
    );

    if (!pharmacist) {
      return NextResponse.json(
        { success: false, message: 'Pharmacist not found in this hospital' },
        { status: 404 }
      );
    }

    await HospitalData.updateOne(
      { HospCode },
      { $pull: { pharmacists: pharmacist._id } }
    );

    await Pharmacist.deleteOne({ _id: pharmacist._id });

    return NextResponse.json(
      { success: true, message: 'Pharmacist deleted successfully' },
      { status: 200 }
    );

  } catch (error) {
    console.error('Error deleting pharmacist:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error', error: error.message },
      { status: 500 }
    );
  }
}, { allowedRoles: ['admin'] });
