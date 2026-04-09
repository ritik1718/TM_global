import { connectdb } from '@/database/db';
import Invitation from '@/models/Invitation';
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';

export async function POST(req, context) {
    try {
        // 1. Connect to Database
        await connectdb();

        // 2. Get Session
        const mockRes = {
            getHeader: (name) => undefined,
            setHeader: (name, value) => {},
        };
        const session = await getServerSession(req, mockRes, authOptions);

        if (!session?.user?.email) {
            return NextResponse.json(
                { message: 'Unauthorized' },
                { status: 401 }
            );
        }

        // 3. Get code from params
        const { code } = await context.params;

        if (!code) {
            return NextResponse.json(
                { message: 'Invitation code is required' },
                { status: 400 }
            );
        }

        // 4. Find Invitation
        const invitation = await Invitation.findOne({
            invitationCode: code.toUpperCase(),
        });

        if (!invitation) {
            return NextResponse.json(
                { message: 'Invitation not found' },
                { status: 404 }
            );
        }

        // 5. Verify invitation belongs to logged-in doctor
        if (invitation.toDoctorEmail !== session.user.email.toLowerCase()) {
            return NextResponse.json(
                { message: 'This invitation is not for you' },
                { status: 403 }
            );
        }

        // 6. Check status
        if (invitation.status !== 'pending') {
            return NextResponse.json(
                { message: `Invitation has already been ${invitation.status}` },
                { status: 400 }
            );
        }

        // 7. Update invitation status
        invitation.status = 'rejected';
        invitation.rejectedAt = new Date();
        await invitation.save();

        return NextResponse.json(
            {
                message: 'Invitation rejected successfully',
                data: invitation,
            },
            { status: 200 }
        );
    } catch (error) {
        console.error('Error rejecting invitation:', error);
        return NextResponse.json(
            { error: `Failed to reject invitation: ${error.message}` },
            { status: 500 }
        );
    }
}
