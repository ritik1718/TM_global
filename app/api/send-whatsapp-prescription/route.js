import { NextResponse } from 'next/server';
import twilio from 'twilio';
import { withAuth } from '@/app/lib/authMiddleware';
import { connectdb } from '@/database/db';
import { Hospitals } from '@/models/HospForm';

export const POST = withAuth(async (req, context) => {
  try {
    const apiKeySid = process.env.TWILIO_ACCOUNT_SID;   // SK...
    const apiSecret = process.env.TWILIO_AUTH_TOKEN;    // hpXY...
    const accountSid = process.env.TWILIO_MAIN_ACCOUNT_SID || 'ACde90f75a49e80cd615039e9d32e2b9f6'; // AC...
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
    let formattedPhone = String(to).replace(/\D/g, '');
    if (formattedPhone.length === 10) {
        formattedPhone = '91' + formattedPhone;
    }

    const client = twilio(apiKeySid, apiSecret, { accountSid });
    const message = await client.messages.create({
      contentSid: process.env.TWILIO_PRESCRIPTION_TEMPLATE_SID,
      from: `whatsapp:${twilioPhoneNumber}`,
      to: `whatsapp:+${formattedPhone}`,
      contentVariables: JSON.stringify({
        '1': hospitalName,
        '2': date,
        '3': time,
        '4': prescriptionUrl,
        '5': patientProfileUrl
      })
    });

    console.log('WhatsApp prescription message sent successfully, SID:', message.sid);
    return NextResponse.json({ success: true, sid: message.sid });

  } catch (error) {
    console.error('Failed to send WhatsApp prescription message:', error);
    return NextResponse.json({ error: 'Failed to send WhatsApp message', details: error.message }, { status: 500 });
  }
}, { allowedRoles: ['admin', 'doctor'] });
