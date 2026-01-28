// app/api/auth/set-hospital/route.js
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { connectdb } from '@/database/db';
import HospitalData from '@/models/HospitalData';

export async function POST(req) {
  try {
    await connectdb();
    
    const session = await getServerSession(authOptions);
    
    if (!session || !session.user) {
      return new Response(
        JSON.stringify({ error: "Authentication required" }), 
        { status: 401 }
      );
    }
    
    const { hospCode } = await req.json();
    
    if (!hospCode) {
      return new Response(
        JSON.stringify({ error: "HospCode is required" }), 
        { status: 400 }
      );
    }
    
    // Optional: Verify that the hospital exists
    const hospitalExists = await HospitalData.findOne({ HospCode: hospCode });
    
    if (!hospitalExists) {
      return new Response(
        JSON.stringify({ error: "Invalid hospital code" }), 
        { status: 404 }
      );
    }
    
    console.log(`Set Hospital API: User ${session.user.email} selected hospital ${hospCode}`);
    
    return new Response(
      JSON.stringify({ 
        success: true, 
        message: "Hospital selected successfully",
        hospCode 
      }), 
      { status: 200 }
    );
    
  } catch (error) {
    console.error("Set hospital error:", error);
    return new Response(
      JSON.stringify({ error: "Failed to set hospital" }), 
      { status: 500 }
    );
  }
}
