import { google } from 'googleapis';

// This code builds the credentials object directly from your .env.local variables.
// It will work on both your local machine and Vercel without any changes.
const credentials = {
  type: "service_account",
  project_id: process.env.GOOGLE_PROJECT_ID,
  client_email: process.env.GOOGLE_CLIENT_EMAIL,
  // This line correctly formats the private key from the environment variable
  private_key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
};

// Authenticate using the credentials object
const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: ['https://www.googleapis.com/auth/calendar'],
});

const calendar = google.calendar({ version: 'v3', auth });

/**
 * Creates a Google Calendar event using the Service Account.
 */
export async function createEventWithServiceAccount(eventDetails) {
    const event = {
        summary: eventDetails.title,
        description: `Scheduled appointment. Please contact the hospital for any changes.`,
        start: {
            dateTime: eventDetails.startTime,
            timeZone: 'Asia/Kolkata',
        },
        end: {
            dateTime: eventDetails.endTime,
            timeZone: 'Asia/Kolkata',
        },
        attendees: [{ email: eventDetails.patientEmail }],
    };

    try {
        const response = await calendar.events.insert({
            calendarId: process.env.GOOGLE_CALENDAR_ID,
            resource: event,
            sendUpdates: 'all', // This sends the email invitation to the patient
        });
        console.log('Event created and invitation sent:', response.data.htmlLink);
        return response.data;
    } catch (error) {
        console.error('Error creating calendar event:', error);
        throw new Error('Failed to create and send calendar event.');
    }
}