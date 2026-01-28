import { NextResponse } from 'next/server';
import { connectdb } from '@/database/db';
import Doctor from '@/models/doctors';
import HospitalData from '@/models/HospitalData';

// Helper function to handle errors
function handleError(error) {
  console.error('API Error:', error);
  
  if (error.code === 11000 && error.keyPattern?.email) {
    return NextResponse.json(
      { success: false, message: 'A doctor with this email already exists' },
      { status: 409 }
    );
  }

  return NextResponse.json(
    { success: false, message: 'Internal server error' },
    { status: 500 }
  );
}

// POST /api/doctors/[HospCode] - Create a new doctor and link to hospital
export async function POST(request, { params }) {
  const { HospCode } = params; // Extract from dynamic route

  try {
    await connectdb();
    
    const data = await request.json();
    const { name, email, phone, specialization, experience, qualification, availability, profilePicture , HospCode } = data;
    
    // Validate required fields
    if (!name || !email || !phone || !specialization || !experience || !qualification || !availability || !profilePicture) {
      return NextResponse.json(
        { success: false, message: 'All fields are required' },
        { status: 400 }
      );
    }
    
    // Validate availability
    if (!availability || !availability.days?.length || !availability.timeSlots?.length) {
      return NextResponse.json(
        { success: false, message: 'Availability days and time slots are required' },
        { status: 400 }
      );
    }

    // Check if hospital exists
    let hospitalData = await HospitalData.findOne({ HospCode });
    if (!hospitalData) {
      return NextResponse.json(
        { success: false, message: 'No hospital found with this HospCode' },
        { status: 404 }
      );
    }

    // Create new doctor
    const doctor = new Doctor(data);
    const savedDoctor = await doctor.save();

    // Add doctor reference to HospitalData
    hospitalData.doctors.push(savedDoctor._id);
    await hospitalData.save();

    return NextResponse.json(
      { success: true, data: savedDoctor, message: 'Doctor added successfully and linked to hospital' },
      { status: 201 }
    );
  } catch (error) {
    return handleError(error);
  }
}

// GET /api/doctors - Get all doctors
export async function GET() {
  try {
    await connectdb();
    
    const doctors = await Doctor.find().sort({ createdAt: -1 });
    if (!doctors.length) {
      return NextResponse.json(
        { success: false, message: 'No doctors found' },
        { status: 404 }
      );
    }
    
    return NextResponse.json({ success: true, data: doctors }, { status: 200 });
  } catch (error) {
    return handleError(error);
  }
}
