// app/api/get-patient/route.js

import { connectdb } from '@/database/db'; // Assuming this connects to MongoDB
import Doctor from '@/models/doctors'; // Mongoose model for Doctors
import Customers from '@/models/Customers'; // Mongoose model for Customers
import { NextResponse } from 'next/server';
import { withAuth } from '@/app/lib/authMiddleware';

// Establish connection to the database
connectdb();

/**
 * Handles GET requests to fetch ALL customer data filtered by a doctor's email.
 *
 * This version uses Mongoose's .populate() method
 * to fetch all customers directly based on the doctorEmail.
 * Pagination has been removed; this API now returns all matching patients.
 *
 * @param {Request} req The incoming Next.js request object.
 * @returns {NextResponse} A JSON response containing all filtered patient data,
 * or an error message.
 */
const getPatientsHandler = async (req) => {
  try {
    // Extract search parameters from the request URL
    const { searchParams } = new URL(req.url);

    // Get the hospital code from query parameters
    const HospCode = searchParams.get('HospCode');
    // Get the doctor's email from query parameters (the filter criterion)
    const doctorEmail = searchParams.get('doctorEmail');

    // Log incoming parameters for debugging
    console.log(`API Call Received (No Pagination):`);
    console.log(`  HospCode: ${HospCode}`);
    console.log(`  doctorEmail: ${doctorEmail}`);
    console.log(`  Fetching all patients for this doctor`);

    // Validate required parameters
    if (!HospCode) {
      console.log('Error: HospCode is missing.');
      return NextResponse.json(
        { msg: 'HospCode is required' },
        { status: 400 }
      );
    }
    if (!doctorEmail) {
      console.log('Error: doctorEmail is missing.');
      return NextResponse.json(
        { msg: 'doctorEmail is required to filter patient data' },
        { status: 400 }
      );
    }

    // Find the doctor globally since we now query the doctor's 'customers' array directly.
    // We match by both email and HospCode to be secure.
    const doctorData = await Doctor.findOne({
      email: new RegExp(doctorEmail, 'i'),
      HospCode: HospCode
    }).populate({
      path: 'customers',
      select: '-invitations -Prescription -prescriptionPDF -documents'
    });

    // Log the result of the initial fetch
    console.log('Doctor Data Found:', doctorData ? doctorData.email : 'None');
    console.log('Populated Customers:', doctorData?.customers?.length || 0);

    // Check if doctor exists and if any customers were found
    if (!doctorData || !doctorData.customers || doctorData.customers.length === 0) {
      console.log(`No patients found for doctorEmail: ${doctorEmail} in HospCode: ${HospCode}.`);
      return NextResponse.json(
        // Updated error message for more context
        { msg: 'No patients found for this doctor' },
        { status: 404 }
      );
    }

    // All filtered customers are now in doctorData.customers
    const filteredCustomers = doctorData.customers;

    // Log the number of filtered customers being returned
    console.log(`Returning ${filteredCustomers.length} customers.`);

    // Return the filtered customer data
    return NextResponse.json({
      data: filteredCustomers,
      totalRecords: filteredCustomers.length, // Total number of records matching the filter
    });

  } catch (error) {
    // Log the error for debugging purposes
    console.error('Error fetching patients:', error.message);
    // Also log the full error stack for more detailed debugging
    console.error('Error stack:', error.stack);
    // Return a 500 status code with a detailed error message.
    return NextResponse.json(
      { msg: 'Error fetching patients', details: error.message },
      { status: 500 }
    );
  }
}

export const GET = withAuth(getPatientsHandler, { allowedRoles: ['admin', 'doctor', 'receptionist', 'technician'] });