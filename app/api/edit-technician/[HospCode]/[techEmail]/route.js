import { NextResponse } from 'next/server';
import { connectdb } from '@/database/db';
import Technician from '@/models/technician';
import HospitalData from '@/models/HospitalData';
import { getServerSession } from 'next-auth'; // Standard import
import { authOptions } from '../../../auth/[...nextauth]/route'; // Adjust path if needed

// --- Helper Function for Security ---
async function authorizeAdmin() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return { 
      error: NextResponse.json(
        { success: false, message: "Unauthorized: Not logged in" }, 
        { status: 401 }
      ) 
    };
  }
  if (session.user.role !== 'admin') {
    return { 
      error: NextResponse.json(
        { success: false, message: "Forbidden: Access restricted to admins" }, 
        { status: 403 }
      ) 
    };
  }
  return { session };
}

// --------------------------------------------------
// --- 1. GET (Fetch a Single Technician) ---
// --------------------------------------------------
export async function GET(request, context) {
  // Admin-only Security
  const { error: authError } = await authorizeAdmin();
  if (authError) return authError;

  // --- NEXT.JS 15 FIX: Await params first ---
  const { HospCode, techEmail } = await context.params;

  try {
    await connectdb();

    if (!HospCode || !techEmail) {
      return NextResponse.json(
        { success: false, message: 'Missing parameters' },
        { status: 400 }
      );
    }

    // Find hospital and populate its technicians
    const hospital = await HospitalData.findOne({ HospCode }).populate('technicians');

    if (!hospital) {
      return NextResponse.json(
        { success: false, message: 'Hospital not found' },
        { status: 404 }
      );
    }

    // Find the specific technician in the populated list
    const technician = hospital.technicians.find(
      tech => tech.email.toLowerCase().trim() === techEmail.toLowerCase().trim()
    );

    if (!technician) {
      return NextResponse.json(
        { success: false, message: 'Technician not found in this hospital' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: technician }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}

// --------------------------------------------------
// --- 2. PUT (Edit a Single Technician) ---
// --------------------------------------------------
export async function PUT(request, context) {
  // Admin-only Security
  const { error: authError } = await authorizeAdmin();
  if (authError) return authError;
  
  // --- NEXT.JS 15 FIX: Await params first ---
  const { HospCode, techEmail } = await context.params;

  try {
    await connectdb();

    const data = await request.json(); // Data to update
    
    // Find hospital and populate its technicians
    const hospital = await HospitalData.findOne({ HospCode }).populate('technicians');

    if (!hospital) {
      return NextResponse.json(
        { success: false, message: 'Hospital not found' },
        { status: 404 }
      );
    }

    // Find the specific technician in the populated list
    const technician = hospital.technicians.find(tech => tech.email === techEmail);

    if (!technician) {
      return NextResponse.json(
        { success: false, message: 'Technician not found in this hospital' },
        { status: 404 }
      );
    }

    // Update the technician document directly
    const updatedTechnician = await Technician.findOneAndUpdate(
      { _id: technician._id },
      { $set: data },
      { new: true, runValidators: true }
    );

    if (!updatedTechnician) {
      return NextResponse.json(
        { success: false, message: 'Failed to update technician' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, data: updatedTechnician, message: 'Technician updated successfully' },
      { status: 200 }
    );

  } catch (error) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}

// --------------------------------------------------
// --- 3. DELETE (Delete a Single Technician) ---
// --------------------------------------------------
export async function DELETE(request, context) {
  // Admin-only Security
  const { error: authError } = await authorizeAdmin();
  if (authError) return authError;
  
  // --- NEXT.JS 15 FIX: Await params first ---
  const { HospCode, techEmail } = await context.params;

  try {
    await connectdb();

    if (!HospCode || !techEmail) {
      return NextResponse.json(
        { success: false, message: 'Missing parameters' },
        { status: 400 }
      );
    }

    // Find hospital and populate its technicians
    const hospital = await HospitalData.findOne({ HospCode }).populate('technicians');

    if (!hospital) {
      return NextResponse.json(
        { success: false, message: 'Hospital not found' },
        { status: 404 }
      );
    }
    
    // Find the specific technician in the populated list
    const technician = hospital.technicians.find(
      tech => tech.email.toLowerCase().trim() === techEmail.toLowerCase().trim()
    );

    if (!technician) {
      return NextResponse.json(
        { success: false, message: 'Technician not found in this hospital' },
        { status: 404 }
      );
    }

    // 1. Pull the technician's ID from the hospital's 'technicians' array
    await HospitalData.updateOne(
      { HospCode },
      { $pull: { technicians: technician._id } }
    );

    // 2. Delete the technician document itself
    await Technician.deleteOne({ _id: technician._id });

    return NextResponse.json(
      { success: true, message: 'Technician deleted successfully' },
      { status: 200 }
    );

  } catch (error) {
    console.error('Error deleting technician:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error', error: error.message },
      { status: 500 }
    );
  }
}