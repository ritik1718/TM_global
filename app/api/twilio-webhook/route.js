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

    // Log ALL incoming params for debugging
    const allParams = {};
    for (const [key, value] of params.entries()) {
      allParams[key] = value;
    }
    console.log('Twilio Webhook received params:', JSON.stringify(allParams));

    const body = params.get('Body')?.trim() || '';
    const from = params.get('From') || ''; // e.g., "whatsapp:+919876543210"

    console.log('Parsed - Body:', body, '| From:', from);

    // Guard: if From is missing, we can't reply
    if (!from) {
      console.error('Webhook Error: Missing From field. All params:', JSON.stringify(allParams));
      return NextResponse.json({ error: 'Missing From field' }, { status: 400 });
    }

    // Ensure 'from' has the whatsapp: prefix for reply
    const toNumber = from.startsWith('whatsapp:') ? from : `whatsapp:${from}`;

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
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;

    console.log('Twilio config - accountSid:', accountSid ? 'SET' : 'MISSING', '| authToken:', authToken ? 'SET' : 'MISSING', '| phoneNumber:', twilioPhoneNumber || 'MISSING');

    const client = twilio(accountSid, authToken);

    const baseUrl = process.env.NEXT_PUBLIC_API_HOST || 'http://localhost:3000';

    // 1. Look up Hospital
    const hospital = await HospitalData.findOne({ HospCode: hospCode }).populate('hospitalDetails').populate('customers');
    
    if (!hospital) {
      // Not a valid hospcode or hospital doesn't exist
      await client.messages.create({
        body: `Hello! We couldn't find a hospital with the code "${body}". Please check the code and try again.\n\n🚀 Powered by Time-Matters`,
        from: `whatsapp:${twilioPhoneNumber}`,
        to: toNumber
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
      const msg = `*Welcome to ${hospitalName}!* 🏥\n\nWe couldn't find a registered profile for your phone number.\n\nPlease register below to book appointments and access your medical records:\n\n🔗 *Registration Link:*\n${registerUrl}\n\n🚀 _Seamlessly Managed & Powered by Time-Matters_`;
      
      await client.messages.create({
        body: msg,
        from: `whatsapp:${twilioPhoneNumber}`,
        to: toNumber
      });
    } else {
      // Patient EXISTS
      const dashboardUrl = `${baseUrl}/hospitals/patientprofile-redirect/${hospCode}`;
      
      // Get latest appointment info
      let appointmentInfo = '';
      if (customer.Pdate && customer.Pdate.length > 0 && customer.Ptime && customer.Ptime.length > 0) {
        const lastDateObj = new Date(customer.Pdate[customer.Pdate.length - 1]);
        const formattedDate = lastDateObj.toLocaleDateString('en-GB', {
          day: '2-digit', month: 'short', year: 'numeric'
        }); // e.g., 10 Jun 2026
        
        let lastTime = customer.Ptime[customer.Ptime.length - 1];
        try {
            const [hours, minutes] = lastTime.split(':');
            let h = parseInt(hours, 10);
            const ampm = h >= 12 ? 'PM' : 'AM';
            h = h % 12;
            h = h ? h : 12; // the hour '0' should be '12'
            lastTime = `${h}:${minutes} ${ampm}`;
        } catch(e) {}
        
        appointmentInfo = `\n\n📅 *Latest Appointment:*\n*${formattedDate}* at *${lastTime}*`;
      }

      // Get latest prescription
      let prescriptionInfo = '';
      if (customer.prescriptionPDF && customer.prescriptionPDF.length > 0) {
        const lastPdf = customer.prescriptionPDF[customer.prescriptionPDF.length - 1];
        prescriptionInfo = `\n\n💊 *Latest Prescription:*\n${lastPdf}`;
      }

      const msg = `*Welcome back to ${hospitalName}, ${customer.name}!* 🎉\n\nHere is your secure medical access:\n\n🔗 *Patient Dashboard:*\n${dashboardUrl}${appointmentInfo}${prescriptionInfo}\n\n🚀 _Seamlessly Managed & Powered by Time-Matters_\n_"Because your health, and your time, matters."_`;
      
      await client.messages.create({
        body: msg,
        from: `whatsapp:${twilioPhoneNumber}`,
        to: toNumber
      });
    }

    return NextResponse.json({ success: true });

  } catch (error) {
    console.error('Webhook Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
