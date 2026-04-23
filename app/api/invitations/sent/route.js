import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { connectdb } from '@/database/db';
import Invitation from '@/models/Invitation';
import { withAuth } from '@/app/lib/authMiddleware';

export const GET = withAuth(async (req) => {
    try {
        const session = await getServerSession(authOptions);

        await connectdb();

        const fromDoctorEmail = session.user.email;

        // Fetch invitations sent by the logged-in doctor
        const sentInvites = await Invitation.find({
            fromDoctorEmail: fromDoctorEmail
        })
            .populate('patientId', 'name email')
            .sort({ createdAt: -1 });

        return new Response(
            JSON.stringify({
                success: true,
                data: sentInvites
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
    } catch (error) {
        console.error('Error fetching sent invitations:', error);
        return new Response(
            JSON.stringify({ message: 'Internal server error' }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
    }
}, { allowedRoles: ['doctor', 'admin'] });
