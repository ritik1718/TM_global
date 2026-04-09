import { connectdb } from '@/database/db';
import Customers from '@/models/Customers';
import Invitation from '@/models/Invitation';
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';

export async function GET(req) {
    try {
        await connectdb();

        const mockRes = {
            getHeader: (name) => undefined,
            setHeader: (name, value) => {},
        };
        const session = await getServerSession(req, mockRes, authOptions);

        if (!session?.user?.email) {
            return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
        }

        // We could theoretically check if session.user.role === 'patient', but sometimes role strings vary. 
        // Best to just check if they exist in the Customers database.
        const patient = await Customers.findOne({ email: session.user.email });

        if (!patient) {
            return NextResponse.json({ message: 'Patient profile not found' }, { status: 404 });
        }

        if (!patient.invitations || patient.invitations.length === 0) {
            return NextResponse.json({ data: [] }, { status: 200 });
        }

        // Fetch details of all invitations using the saved codes
        const patientInvitations = await Invitation.find({
            invitationCode: { $in: patient.invitations }
        }).sort({ createdAt: -1 });

        return NextResponse.json({ data: patientInvitations }, { status: 200 });
        
    } catch (error) {
        console.error('Error fetching patient invitations:', error);
        return NextResponse.json(
            { error: `Failed to fetch access codes: ${error.message}` },
            { status: 500 }
        );
    }
}
