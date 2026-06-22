import { NextResponse } from 'next/server';
import twilio from 'twilio';
import { withAuth } from '@/app/lib/authMiddleware';
import { connectdb } from '@/database/db';
import { Hospitals } from '@/models/HospForm';

export const POST = withAuth(async (req, context) => {
  try {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const twilioPhoneNumber = process.env.TWILIO_PHONE_NUMBER;

    if (accountSid && !accountSid.startsWith('AC')) {
        console.error('Invalid Twilio Account SID. It must start with AC.');
    }
    const hospCode = context.hospCode;
    if (!hospCode) {
      return NextResponse.json({ error: 'Hospital context required' }, { status: 400 });
    }

    // Optimize DB calls by using the cached tier from the session token
    let currentTier = context.session?.user?.tier;
    
    // Fallback if the token hasn't refreshed yet
    if (!currentTier) {
      await connectdb();
      const hospitalRecord = await Hospitals.findOne({ HospCode: hospCode }).select('tier');
      currentTier = hospitalRecord?.tier || 'tier1';
    }

    if (!['tier3', 'tier4', 'tier5'].includes(currentTier)) {
      console.log(`Blocked WhatsApp message for ${hospCode}. Current tier: ${currentTier}`);
      return NextResponse.json({ error: 'WhatsApp messaging is only available for Tier 3, 4, and 5 subscriptions.' }, { status: 403 });
    }

    const { to, hospitalName, date, time, prescriptionUrl, patientProfileUrl } = await req.json();

    if (!to || !hospitalName || !date || !time || !prescriptionUrl || !patientProfileUrl) {
      return NextResponse.json({ error: 'Missing required fields for WhatsApp template' }, { status: 400 });
    }

    // Format phone number to include country code if missing (assuming India +91 as default if length is 10)
    let formattedPhone = to.replace(/\D/g, '');
    if (formattedPhone.length === 10) {
        formattedPhone = '91' + formattedPhone;
    }

    // The body MUST exactly match the approved Twilio WhatsApp template
    const messageBody = `Hello! 👋 

Your appointment details for ${hospitalName} are confirmed. 

📅 Date: ${date}
⏰ Time: ${time}

Here are your secure medical links:
💊 Prescription: ${prescriptionUrl}
👤 Patient Profile: ${patientProfileUrl}

Thank you for choosing ${hospitalName}. 

🚀 Seamlessly Managed & Powered by Time-Matters
"Because your health, and your time, matters."`;

    const client = twilio(accountSid, authToken);
    const message = await client.messages.create({
      body: messageBody,
      from: `whatsapp:${twilioPhoneNumber}`,
      to: `whatsapp:+${formattedPhone}`
    });

    console.log('WhatsApp prescription message sent successfully, SID:', message.sid);
    return NextResponse.json({ success: true, sid: message.sid });

  } catch (error) {
    console.error('Failed to send WhatsApp prescription message:', error);
    return NextResponse.json({ error: 'Failed to send WhatsApp message', details: error.message }, { status: 500 });
  }
}, { allowedRoles: ['admin', 'doctor'] });
