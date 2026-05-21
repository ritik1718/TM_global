import { NextResponse } from 'next/server';
import { connectdb } from '@/database/db';
import Doctor from '@/models/doctors';

// Ensure DB connection
connectdb();

export async function POST(req, { params }) {
  const { hospcode } = params; // Note: case as defined in folder name
  try {
    const { doctorId, isActive } = await req.json();
    if (!doctorId || typeof isActive !== 'boolean') {
      return NextResponse.json({ message: 'doctorId and isActive (boolean) are required' }, { status: 400 });
    }
    // Verify doctor belongs to the hospital (optional but good practice)
    const doctor = await Doctor.findOne({ _id: doctorId, HospCode: hospcode });
    if (!doctor) {
      return NextResponse.json({ message: 'Doctor not found for this hospital' }, { status: 404 });
    }
    doctor.isActive = isActive;
    await doctor.save();
    return NextResponse.json({ message: 'Doctor status updated successfully', doctor }, { status: 200 });
  } catch (error) {
    console.error('Error updating doctor isActive:', error);
    return NextResponse.json({ message: 'Internal server error', error: error.message }, { status: 500 });
  }
}
