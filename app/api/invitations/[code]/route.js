import { connectdb } from '@/database/db';
import Invitation from '@/models/Invitation';
import { NextResponse } from 'next/server';

export async function GET(req, context) {
    try {
        // 1. Connect to Database
        await connectdb();

        // 2. Get code from params
        const { code } = await context.params;

        if (!code) {
            return NextResponse.json(
                { message: 'Invitation code is required' },
                { status: 400 }
            );
        }

        // 3. Find Invitation by Code
        const invitation = await Invitation.findOne({
            invitationCode: code.toUpperCase(),
        }).populate('patientId', 'name email city state');

        if (!invitation) {
            return NextResponse.json(
                { message: 'Invitation not found' },
                { status: 404 }
            );
        }

        // 4. Check if expired
        if (new Date() > invitation.expiresAt) {
            invitation.status = 'expired';
            await invitation.save();
            return NextResponse.json(
                { message: 'Invitation has expired' },
                { status: 410 }
            );
        }

        // 5. Check if already accepted or rejected
        if (invitation.status !== 'pending') {
            return NextResponse.json(
                {
                    message: `Invitation has already been ${invitation.status}`,
                    data: invitation,
                },
                { status: 400 }
            );
        }

        return NextResponse.json(
            { data: invitation },
            { status: 200 }
        );
    } catch (error) {
        console.error('Error fetching invitation:', error);
        return NextResponse.json(
            { error: `Failed to fetch invitation: ${error.message}` },
            { status: 500 }
        );
    }
}
