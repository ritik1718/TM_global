import { NextResponse } from 'next/server';
import { v2 as cloudinary } from 'cloudinary';
import { getServerSession } from "next-auth/next";
import { authOptions } from '../auth/[...nextauth]/route'; 
import { withAuth } from '@/app/lib/authMiddleware';

cloudinary.config({ 
  cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME, 
  api_key: process.env.CLOUDINARY_API_KEY, 
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true
});

export const POST = withAuth(async (request) => {
  // Session is handled by withAuth

  const { publicId } = await request.json();
  if (!publicId) {
    return NextResponse.json({ error: 'Public ID is required' }, { status: 400 });
  }

  try {
    const signedUrl = cloudinary.utils.private_download_url(publicId, {
      resource_type: 'raw',
      type: 'upload',
      expires_at: Math.floor(Date.now() / 1000) + 60,
    });
    
    return NextResponse.json({ url: signedUrl });

  } catch (error) {
    console.error("Error generating signed URL:", error);
    return NextResponse.json({ error: 'Could not generate URL' }, { status: 500 });
  }
}, { allowedRoles: ['admin', 'doctor', 'patient'] });
