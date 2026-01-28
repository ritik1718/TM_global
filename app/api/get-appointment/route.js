// app/api/get-patient/route.js

import { connectdb } from '@/database/db'; // Assuming this connects to MongoDB
import HospitalData from '@/models/HospitalData'; // Mongoose model for Hospital Data
import { NextResponse } from 'next/server';

// Establish connection to the database
connectdb();

/**
 * Handles GET requests to fetch customer data filtered by a doctor's email (patientDR)
 * and specific appointment statuses ('Approved', 'Not Approved', 'ALLDONE').
 *
 * @param {Request} req The incoming Next.js request object.
 * @returns {NextResponse} A JSON response containing all filtered patient data,
 * or an error message.
 */
export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const HospCode = searchParams.get('HospCode');
    const doctorEmail = searchParams.get('doctorEmail');

    // Define the list of statuses to fetch
    const statusesToFetch = ['Not Approved','CANCELED', 'ALLDONE'];

    console.log(`API Call Received:`);
    console.log(`  HospCode: ${HospCode}`);
    console.log(`  doctorEmail: ${doctorEmail}`);
    console.log(`  Filtering for statuses: ${statusesToFetch.join(', ')}`);

    if (!HospCode || !doctorEmail) {
      return NextResponse.json(
        { msg: 'HospCode and doctorEmail are required' },
        { status: 400 }
      );
    }

    // Find the hospital data and populate customers matching the criteria.
    // The 'match' option filters customers based on the doctor's email
    // AND an appointmentStatus that is IN the specified array.
    const hospitalData = await HospitalData.findOne({ HospCode }).populate({
      path: 'customers',
      match: {
        patientDR: new RegExp(doctorEmail, 'i'),
        // <<< MODIFICATION: Use the $in operator for multiple status values
        appointmentStatus: { $in: statusesToFetch }
      },
    });

    if (!hospitalData || !hospitalData.customers || hospitalData.customers.length === 0) {
      console.log(`No patients found for doctor ${doctorEmail} with the required statuses.`);
      return NextResponse.json(
        { msg: 'No relevant patients found for this doctor' },
        { status: 404 }
      );
    }

    const filteredCustomers = hospitalData.customers;
    console.log(`Returning ${filteredCustomers.length} filtered customers.`);

    return NextResponse.json({
      data: filteredCustomers,
      totalRecords: filteredCustomers.length,
    });

  } catch (error) {
    console.error('Error fetching patients by status:', error.message, error.stack);
    return NextResponse.json(
      { msg: 'Error fetching patients', details: error.message },
      { status: 500 }
    );
  }
}