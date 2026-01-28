// app/api/get-patient/route.js

import { connectdb } from '@/database/db'; // Assuming this connects to MongoDB
import HospitalData from '@/models/HospitalData'; // Mongoose model for Hospital Data
import Customers from '@/models/Customers'; // Mongoose model for Customers
import { NextResponse } from 'next/server';

// Establish connection to the database
connectdb();

/**
 * Handles GET requests to fetch APPROVED customer data filtered by a doctor's email (patientDR).
 *
 * This version uses Mongoose's .populate() method with a 'match' option
 * to filter customers directly based on the doctorEmail AND an 'Approved' appointmentStatus.
 * Pagination has been removed; this API now returns all matching patients.
 *
 * @param {Request} req The incoming Next.js request object.
 * @returns {NextResponse} A JSON response containing all filtered patient data,
 * or an error message.
 */
export async function GET(req) {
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
    console.log(`  Filtering for status: Approved`); // Added log for clarity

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

    // Find the hospital data by HospCode and populate its customers.
    // The 'match' option inside populate will filter the customers
    // based on BOTH the patientDR and appointmentStatus fields.
    const hospitalData = await HospitalData.findOne({ HospCode }).populate({
      path: 'customers',
      // Use a regular expression for case-insensitive matching of the doctor's email.
      match: {
        patientDR: new RegExp(doctorEmail, 'i'),
        appointmentStatus: 'Approved' // <<< MODIFICATION: Added status filter
      },
    });

    // Log the result of the initial hospital data fetch
    console.log('Hospital Data Found:', hospitalData ? hospitalData.HospCode : 'None');
    console.log('Populated Approved Customers (after match):', hospitalData?.customers?.length || 0);

    // Check if hospital data exists and if any approved customers were found after filtering.
    if (!hospitalData || !hospitalData.customers || hospitalData.customers.length === 0) {
      console.log(`No approved patients found for doctorEmail: ${doctorEmail} in HospCode: ${HospCode}.`);
      return NextResponse.json(
        // MODIFICATION: Updated error message for more context
        { msg: 'No approved patients found for this doctor' },
        { status: 404 }
      );
    }

    // All filtered customers are now in hospitalData.customers
    const filteredCustomers = hospitalData.customers;

    // Log the number of filtered customers being returned
    console.log(`Returning ${filteredCustomers.length} approved customers.`);

    // Return the filtered customer data
    return NextResponse.json({
      data: filteredCustomers,
      totalRecords: filteredCustomers.length, // Total number of records matching the filter
    });

  } catch (error) {
    // Log the error for debugging purposes
    console.error('Error fetching approved patients:', error.message);
    // Also log the full error stack for more detailed debugging
    console.error('Error stack:', error.stack);
    // Return a 500 status code with a detailed error message.
    return NextResponse.json(
      { msg: 'Error fetching approved patients', details: error.message },
      { status: 500 }
    );
  }
}