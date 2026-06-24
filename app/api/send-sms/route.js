import { NextResponse } from 'next/server';
import twilio from 'twilio';
import { withAuth } from '@/app/lib/authMiddleware';
import moment from 'moment';

// Log variables as soon as the file is loaded
console.log("TWILIO_ACCOUNT_SID:", process.env.TWILIO_ACCOUNT_SID);
console.log("TWILIO_AUTH_TOKEN:", process.env.TWILIO_AUTH_TOKEN ? 'Loaded' : 'Not Loaded'); // Hide token for security
console.log("TWILIO_PHONE_NUMBER:", process.env.TWILIO_PHONE_NUMBER);

export const POST = withAuth(async (req) => {
  try {
    const apiKeySid = process.env.TWILIO_ACCOUNT_SID;   // SK... API Key
    const apiSecret = process.env.TWILIO_AUTH_TOKEN;     // API Secret
    const accountSid = process.env.TWILIO_MAIN_ACCOUNT_SID; // AC... real Account SID
    const twilioPhoneNumber = process.env.TWILIO_PHONE_NUMBER;

    if (accountSid && !accountSid.startsWith('AC')) {
        console.error('Invalid Twilio Account SID. It must start with AC.');
    }
    const { to, date, time } = await req.json();

    if (!to || !date || !time) {
      return NextResponse.json({ error: 'Missing required fields: patient phone, date, or time' }, { status: 400 });
    }

    // Format date and time for a user-friendly message
    const formattedDate = moment(date).format('dddd, MMMM Do YYYY');
    const formattedTime = moment(time, 'HH:mm').format('h:mm A');

    const messageBody = `Hello! Your appointment with MediCare is confirmed. 
🗓️ Date: ${formattedDate}
⏰ Time: ${formattedTime}
Please arrive 15 minutes early. We look forward to seeing you!`;

    // Format phone number to include country code if missing (assuming India +91 as default if length is 10)
    let formattedPhone = String(to).replace(/\D/g, '');
    if (formattedPhone.length === 10) {
        formattedPhone = '91' + formattedPhone;
    }

    // Send the message via WhatsApp
    const client = twilio(apiKeySid, apiSecret, { accountSid });
    const message = await client.messages.create({
      body: messageBody,
      from: `whatsapp:${twilioPhoneNumber}`, // Your Twilio WhatsApp number
      to: `whatsapp:+${formattedPhone}` // Patient's WhatsApp number (must include country code)
    });

    console.log('WhatsApp message sent successfully, SID:', message.sid);
    return NextResponse.json({ success: true, message: 'WhatsApp message sent successfully!', sid: message.sid });

  } catch (error) {
    console.error('Failed to send WhatsApp message:', error);
    const errorMessage = error.message || 'An unknown error occurred while sending the message.';
    return NextResponse.json({ error: 'Failed to send WhatsApp message', details: errorMessage }, { status: 500 });
  }
}, { allowedRoles: ['admin', 'doctor', 'receptionist'] });