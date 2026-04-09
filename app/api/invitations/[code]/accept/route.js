import { connectdb } from '@/database/db';
import Invitation from '@/models/Invitation';
import HospitalData from '@/models/HospitalData';
import Doctor from '@/models/doctors';
import { Customers } from '@/models/Customers';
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

        // 7. Check if expired
        if (new Date() > invitation.expiresAt) {
            invitation.status = 'expired';
            await invitation.save();
            return NextResponse.json(
                { message: 'Invitation has expired' },
                { status: 410 }
            );
        }

        // 8. Add patient to hospital
        await HospitalData.updateOne(
            { HospCode: invitation.toHospCode },
            { $addToSet: { customers: invitation.patientId } }
        );

        // 9. Add patient to doctor and cross-link doctor to patient
        const receivingDoctor = await Doctor.findOneAndUpdate(
            { 
                email: { $regex: new RegExp(`^${invitation.toDoctorEmail}$`, 'i') },
                HospCode: invitation.toHospCode
            },
            { $addToSet: { customers: invitation.patientId } },
            { new: true }
        );

        if (receivingDoctor) {
            // Give patient access to this doctor in their own schema
            await Customers.updateOne(
                { _id: invitation.patientId },
                { $addToSet: { doctors: receivingDoctor._id } }
            );
        }

        // 10. Update invitation status
        invitation.status = 'accepted';
        invitation.acceptedAt = new Date();
        await invitation.save();

        return NextResponse.json(
            {
                message: 'Invitation accepted successfully',
                data: invitation,
            },
            { status: 200 }
        );
    } catch (error) {
        console.error('Error accepting invitation:', error);
        return NextResponse.json(
            { error: `Failed to accept invitation: ${error.message}` },
            { status: 500 }
        );
    }
}
