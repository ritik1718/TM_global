import { connectdb } from '@/database/db';
import Invitation from '@/models/Invitation';
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { withAuth } from '@/app/lib/authMiddleware';

export const GET = withAuth(async (req) => {
    try {
        // 1. Connect to Database
        await connectdb();

        // 2. Get Session handling is managed by withAuth but we might need it for user data
        const mockRes = {
            getHeader: (name) => undefined,
            setHeader: (name, value) => {},
        };
        const session = await getServerSession(req, mockRes, authOptions);

        // 3. Fetch Pending Invitations
        const now = new Date();
        const pendingInvitations = await Invitation.find({
            toDoctorEmail: session.user.email.toLowerCase(),
            status: 'pending',
            expiresAt: { $gt: now },
        })
            .populate('patientId', 'name email')
            .sort({ createdAt: -1 });

        // 4. Count pending invitations
        const pendingCount = pendingInvitations.length;

        return NextResponse.json(
            {
                data: pendingInvitations,
                totalPending: pendingCount,
            },
            { status: 200 }
        );
    } catch (error) {
        console.error('Error fetching pending invitations:', error);
        return NextResponse.json(
            { error: `Failed to fetch invitations: ${error.message}` },
            { status: 500 }
        );
    }
}, { allowedRoles: ['doctor', 'admin'] });
