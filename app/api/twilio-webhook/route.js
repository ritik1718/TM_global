import { NextResponse } from 'next/server';
import { connectdb } from '@/database/db';
import HospitalData from '@/models/HospitalData';
import { Hospitals } from '@/models/HospForm'; // Required to register "Hospitals" schema for populate()
import { Customers } from '@/models/Customers';
import twilio from 'twilio';

export async function POST(req) {
  try {
    const text = await req.text();
    const params = new URLSearchParams(text);
    const body = params.get('Body')?.trim() || '';
    const from = params.get('From') || ''; // e.g., "whatsapp:+919876543210"
    
    // Connect to database
    await connectdb();

    // Extract hospital code from the body
    const hospCode = body.toUpperCase();
    
    // Parse phone number from 'From'
    // Usually it's whatsapp:+919876543210. We extract digits and take the last 10.
    const digitsOnly = from.replace(/\D/g, '');
    const phoneNo = digitsOnly.length > 10 ? digitsOnly.slice(-10) : digitsOnly;
    const phoneNumInt = parseInt(phoneNo, 10);

    const twilioPhoneNumber = process.env.TWILIO_PHONE_NUMBER;
    const apiKeySid = process.env.TWILIO_ACCOUNT_SID;   // SK... API Key
    const apiSecret = process.env.TWILIO_AUTH_TOKEN;     // API Secret
    const accountSid = process.env.TWILIO_MAIN_ACCOUNT_SID; // AC... real Account SID
    const client = twilio(apiKeySid, apiSecret, { accountSid });

    const baseUrl = process.env.NEXT_PUBLIC_API_HOST || 'http://localhost:3000';

    // 1. Look up Hospital
    const hospital = await HospitalData.findOne({ HospCode: hospCode }).populate('hospitalDetails').populate('customers');
    
    if (!hospital) {
      // Not a valid hospcode or hospital doesn't exist
      await client.messages.create({
        body: `Hello! We couldn't find a hospital with the code "${body}". Please check the code and try again.\n\n🚀 Powered by Time-Matters`,
        from: `whatsapp:${twilioPhoneNumber}`,
        to: from
      });
      return NextResponse.json({ success: true });
    }

    const hospitalName = hospital.hospitalDetails?.Hospitalname || hospCode;

    // 2. Look up Patient in this hospital
    // We check if a Customer with this phone exists in this hospital's context.
    const customer = hospital.customers.find(cust => cust.phone === phoneNumInt);

    if (!customer) {
      // Patient DOES NOT exist
      const registerUrl = `${baseUrl}/hospitals/${hospCode}`;
      const msg = `Welcome to ${hospitalName}!\n\nWe couldn't find a registered profile for your phone number.\n\nPlease register here to book appointments and access your medical records:\n🔗 Registration Link: ${registerUrl}\n\n🚀 Seamlessly Managed & Powered by Time-Matters`;
      
      await client.messages.create({
        body: msg,
        from: `whatsapp:${twilioPhoneNumber}`,
        to: from
      });
    } else {
      // Patient EXISTS
      const dashboardUrl = `${baseUrl}/hospitals/patientprofile-redirect/${hospCode}`;
      
      // Get latest appointment info
      let appointmentInfo = '';
      if (customer.Pdate && customer.Pdate.length > 0 && customer.Ptime && customer.Ptime.length > 0) {
        const lastDate = new Date(customer.Pdate[customer.Pdate.length - 1]).toLocaleDateString('en-US', {
          weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
        });
        const lastTime = customer.Ptime[customer.Ptime.length - 1];
        appointmentInfo = `\n📅 Latest Appointment: ${lastDate} at ${lastTime}`;
      }

      // Get latest prescription
      let prescriptionInfo = '';
      if (customer.prescriptionPDF && customer.prescriptionPDF.length > 0) {
        const lastPdf = customer.prescriptionPDF[customer.prescriptionPDF.length - 1];
        prescriptionInfo = `\n💊 Latest Prescription: ${lastPdf}`;
      }

      const msg = `Welcome back to ${hospitalName}, ${customer.name}!\n\nHere are your secure medical links:\n🔗 Patient Dashboard: ${dashboardUrl}${appointmentInfo}${prescriptionInfo}\n\n🚀 Seamlessly Managed & Powered by Time-Matters\n"Because your health, and your time, matters."`;
      
      await client.messages.create({
        body: msg,
        from: `whatsapp:${twilioPhoneNumber}`,
        to: from
      });
    }

    return NextResponse.json({ success: true });

  } catch (error) {
    console.error('Webhook Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
