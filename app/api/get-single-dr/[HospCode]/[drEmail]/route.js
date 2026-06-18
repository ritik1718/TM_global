import { NextResponse } from 'next/server';
import { connectdb } from '@/database/db';
import Doctor from '@/models/doctors';
import HospitalData from '@/models/HospitalData';
import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
    cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true
});

// --- 1. GET Request ---
export async function GET(request, { params }) {
    try {
        await connectdb();
        
        // NEXT.JS 15 FIX: Await params first
        const { HospCode, drEmail } = await params; 

        if (!HospCode || !drEmail) {
            return NextResponse.json(
                { success: false, message: 'Missing parameters' },
                { status: 400 }
            );
        }
        
        const hospital = await HospitalData.findOne({ HospCode }).populate('doctors');

        if (!hospital) {
            return NextResponse.json(
                { success: false, message: 'Hospital not found' },
                { status: 404 }
            );
        }

        const doctor = hospital.doctors.find(
            doc => doc.email.toLowerCase().trim() === drEmail.toLowerCase().trim()
        );
        
        if (!doctor) {
            return NextResponse.json(
                { success: false, message: 'Doctor not found in this hospital' },
                { status: 404 }
            );
        }

        return NextResponse.json({ success: true, data: doctor }, { status: 200 });
    } catch (error) {
        return NextResponse.json(
            { success: false, message: error.message },
            { status: 500 }
        );
    }
}

// --- 2. PUT Request ---
export async function PUT(request, { params }) {
    try {
        await connectdb();

        // NEXT.JS 15 FIX: Await params first
        const { HospCode, drEmail } = await params; 
        
        const data = await request.json();

        const hospital = await HospitalData.findOne({ HospCode }).populate('doctors');

        if (!hospital) {
            return NextResponse.json(
                { success: false, message: 'Hospital not found' },
                { status: 404 }
            );
        }

        const doctor = hospital.doctors.find(doc => doc.email === drEmail);

        if (!doctor) {
            return NextResponse.json(
                { success: false, message: 'Doctor not found in this hospital' },
                { status: 404 }
            );
        }

        const updatedDoctor = await Doctor.findOneAndUpdate(
            { _id: doctor._id }, 
            { $set: data }, 
            { new: true, runValidators: true }
        );

        if (!updatedDoctor) {
            return NextResponse.json(
                { success: false, message: 'Failed to update doctor' },
                { status: 500 }
            );
        }

        return NextResponse.json(
            { success: true, data: updatedDoctor, message: 'Doctor updated successfully' },
            { status: 200 }
        );

    } catch (error) {
        return NextResponse.json(
            { success: false, message: error.message },
            { status: 500 }
        );
    }
}

// --- 3. DELETE Request ---
export async function DELETE(request, { params }) {
    try {
        await connectdb();

        // NEXT.JS 15 FIX: Await params first
        const { HospCode, drEmail } = await params;

        if (!HospCode || !drEmail) {
            return NextResponse.json(
                { success: false, message: 'Missing parameters' },
                { status: 400 }
            );
        }

        const hospital = await HospitalData.findOne({ HospCode }).populate('doctors');

        if (!hospital) {
            return NextResponse.json(
                { success: false, message: 'Hospital not found' },
                { status: 404 }
            );
        }

        const doctor = hospital.doctors.find(
            doc => doc.email.toLowerCase().trim() === drEmail.toLowerCase().trim()
        );

        if (!doctor) {
            return NextResponse.json(
                { success: false, message: 'Doctor not found in this hospital' },
                { status: 404 }
            );
        }

        const getPublicIdFromUrl = (url) => {
            if (!url) return null;
            try {
                const regex = /upload\/(?:v\d+\/)?([^\.]+)/;
                const match = url.match(regex);
                return match ? match[1] : null;
            } catch (error) {
                console.error("Error extracting public_id from URL:", error);
                return null;
            }
        };

        if (doctor.profilePicture) {
            const publicId = getPublicIdFromUrl(doctor.profilePicture);
            if (publicId) {
                try {
                    await cloudinary.uploader.destroy(publicId);
                    console.log(`Deleted profile picture from Cloudinary: ${publicId}`);
                } catch (err) {
                    console.error('Error deleting profile picture from Cloudinary:', err);
                }
            }
        }

        if (doctor.signature) {
            const publicId = getPublicIdFromUrl(doctor.signature);
            if (publicId) {
                try {
                    await cloudinary.uploader.destroy(publicId);
                    console.log(`Deleted signature from Cloudinary: ${publicId}`);
                } catch (err) {
                    console.error('Error deleting signature from Cloudinary:', err);
                }
            }
        }

        // Remove doctor reference from HospitalData
        await HospitalData.updateOne(
            { HospCode },
            { $pull: { doctors: doctor._id } }
        );

        // Delete the actual Doctor document
        await Doctor.deleteOne({ _id: doctor._id });

        return NextResponse.json(
            { success: true, message: 'Doctor deleted successfully' },
            { status: 200 }
        );

    } catch (error) {
        console.error('Error deleting doctor:', error);
        return NextResponse.json(
            { success: false, message: 'Internal server error', error: error.message },
            { status: 500 }
        );
    }
}