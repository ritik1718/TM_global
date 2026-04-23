import { connectdb } from '@/database/db';
import Invitation from '@/models/Invitation';
import Customers from '@/models/Customers';
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { withAuth } from '@/app/lib/authMiddleware';

// Generate random invitation code
function generateInvitationCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = 'INV';
    for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
}

export const POST = withAuth(async (req) => {
    try {
        // 1. Connect to Database
        await connectdb();

        // Session is handled by withAuth but we might need it for user data
        const mockRes = {
            getHeader: (name) => undefined,
            setHeader: (name, value) => {},
        };
        const session = await getServerSession(req, mockRes, authOptions);

        // 3. Parse Body
        const data = await req.json();
        const { toHospCode, toDoctorEmail, patientId } = data;

        // 4. Validate Fields
        if (!toHospCode || !toDoctorEmail || !patientId) {
            return NextResponse.json(
                { message: 'Missing required fields: toHospCode, toDoctorEmail, patientId' },
                { status: 400 }
            );
        }

        // 5. Verify Patient Exists
        const patient = await Customers.findById(patientId);
        if (!patient) {
            return NextResponse.json(
                { message: 'Patient not found' },
                { status: 404 }
            );
        }

        // 6. Generate Unique Code
        let invitationCode;
        let codeExists = true;
        let attempts = 0;

        while (codeExists && attempts < 10) {
            invitationCode = generateInvitationCode();
            const existing = await Invitation.findOne({ invitationCode });
            codeExists = !!existing;
            attempts++;
        }

        if (codeExists) {
            return NextResponse.json(
                { message: 'Failed to generate unique invitation code' },
                { status: 500 }
            );
        }

        // 7. Create Invitation
        const invitation = new Invitation({
            invitationCode,
            fromHospCode: session.user.hospCode,
            toHospCode,
            fromDoctorEmail: session.user.email,
            toDoctorEmail: toDoctorEmail.toLowerCase(),
            patientId,
            patientName: patient.name,
            patientEmail: patient.email,
            status: 'pending',
        });

        const savedInvitation = await invitation.save();

        // 8. Add logic to push the invitationCode to customer's schema
        await Customers.updateOne(
            { _id: patientId },
            { $push: { invitations: savedInvitation.invitationCode } }
        );

        return NextResponse.json(
            {
                message: 'Invitation created successfully',
                data: {
                    toHospCode: savedInvitation.toHospCode,
                    toDoctorEmail: savedInvitation.toDoctorEmail,
                    patientName: savedInvitation.patientName,
                },
            },
            { status: 201 }
        );
    } catch (error) {
        console.error('Error creating invitation:', error);
        return NextResponse.json(
            { error: `Failed to create invitation: ${error.message}` },
            { status: 500 }
        );
    }
}, { allowedRoles: ['doctor', 'admin'] });
