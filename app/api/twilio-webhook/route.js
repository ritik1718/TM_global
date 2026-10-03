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
    const from = params.get('From') || params.get('Author') || ''; // handles both standard and Conversations webhooks

    console.log('Parsed - Body:', body, '| From:', from);

    const twiml = new twilio.twiml.MessagingResponse();

    // Guard: if From is missing, return empty TwiML
    if (!from) {
      console.error('Webhook Error: Missing From/Author field. All params:', JSON.stringify(allParams));
      return new NextResponse(twiml.toString(), {
        headers: { 'Content-Type': 'text/xml' },
        status: 200,
      });
    }

    // Helper to send message via REST API in parallel (backup method)
    const sendRestMessage = async (replyText) => {
      try {
        const accountSid = process.env.TWILIO_ACCOUNT_SID;
        const authToken = process.env.TWILIO_AUTH_TOKEN;
        const rawPhone = process.env.TWILIO_PHONE_NUMBER || '+19706496265';
        const cleanPhone = rawPhone.replace(/^whatsapp:/i, '').trim();

        if (accountSid && authToken) {
          const client = twilio(accountSid, authToken);
          const toNumber = from.startsWith('whatsapp:') ? from : `whatsapp:${from}`;
          await client.messages.create({
            body: replyText,
            from: `whatsapp:${cleanPhone}`,
            to: toNumber,
          });
          console.log('REST API message dispatched successfully to', toNumber);
        }
      } catch (e) {
        console.error('REST API dispatch notice (TwiML will cover):', e.message);
      }
    };

    // Connect to database
    await connectdb();

    // Extract hospital code from the body
    const hospCode = body.toUpperCase();
    
    // Parse phone number from 'From'
    const digitsOnly = from.replace(/\D/g, '');
    const phoneNo = digitsOnly.length > 10 ? digitsOnly.slice(-10) : digitsOnly;
    const phoneNumInt = parseInt(phoneNo, 10);

    const baseUrl = process.env.NEXT_PUBLIC_API_HOST || 'https://www.time-matters.fit';

    // 1. Look up Hospital
    const hospital = await HospitalData.findOne({ HospCode: hospCode }).populate('hospitalDetails').populate('customers');
    
    if (!hospital) {
      const msg = `Hello! We couldn't find a hospital with the code "${body}". Please check the code and try again.\n\n🚀 Powered by Time-Matters`;
      twiml.message(msg);
      await sendRestMessage(msg);
      return new NextResponse(twiml.toString(), {
        headers: { 'Content-Type': 'text/xml' },
        status: 200,
      });
    }

    const hospitalName = hospital.hospitalDetails?.Hospitalname || hospCode;

    // 2. Look up Patient in this hospital
    const customer = hospital.customers?.find(cust => cust.phone === phoneNumInt);

    if (!customer) {
      // Patient DOES NOT exist
      const registerUrl = `${baseUrl}/hospitals/${hospCode}`;
      const msg = `*Welcome to ${hospitalName}!* 🏥\n\nWe couldn't find a registered profile for your phone number.\n\nPlease register below to book appointments and access your medical records:\n\n🔗 *Registration Link:*\n${registerUrl}\n\n🚀 _Seamlessly Managed & Powered by Time-Matters_`;
      twiml.message(msg);
      await sendRestMessage(msg);
    } else {
      // Patient EXISTS
      const dashboardUrl = `${baseUrl}/hospitals/patientprofile-redirect/${hospCode}`;
      
      // Get latest appointment info
      let appointmentInfo = '';
      if (customer.Pdate && customer.Pdate.length > 0 && customer.Ptime && customer.Ptime.length > 0) {
        const lastDateObj = new Date(customer.Pdate[customer.Pdate.length - 1]);
        const formattedDate = lastDateObj.toLocaleDateString('en-GB', {
          day: '2-digit', month: 'short', year: 'numeric'
        });
        
        let lastTime = customer.Ptime[customer.Ptime.length - 1];
        try {
          const [hours, minutes] = lastTime.split(':');
          let h = parseInt(hours, 10);
          const ampm = h >= 12 ? 'PM' : 'AM';
          h = h % 12;
          h = h ? h : 12;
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
      twiml.message(msg);
      await sendRestMessage(msg);
    }

    return new NextResponse(twiml.toString(), {
      headers: { 'Content-Type': 'text/xml' },
      status: 200,
    });

  } catch (error) {
    console.error('Webhook Error:', error);
    const twiml = new twilio.twiml.MessagingResponse();
    twiml.message('An error occurred while processing your request. Please try again later.');
    return new NextResponse(twiml.toString(), {
      headers: { 'Content-Type': 'text/xml' },
      status: 200,
    });
  }
}
