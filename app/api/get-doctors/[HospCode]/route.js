import { NextResponse } from "next/server";
import { connectdb } from "@/database/db";
import HospitalData from "@/models/HospitalData";
import Doctor from "@/models/doctors";

connectdb();

export async function GET(req, context) {
  const { HospCode } = await context.params; // Get HospCode from params

  try {
    // Find hospital and populate doctors
    const hospital = await HospitalData.findOne({ HospCode }).populate("doctors");

    if (!hospital) {
      return NextResponse.json({ message: "Hospital not found" }, { status: 404 });
    }

    if (!hospital.doctors || hospital.doctors.length === 0) {
      return NextResponse.json({ message: "No doctors available in this hospital" }, { status: 404 });
    }

    return NextResponse.json(hospital.doctors, { status: 200 });
  } catch (error) {
    console.error("Error fetching doctors:", error);
    return NextResponse.json(
      { message: "Internal server error", error: error.message },
      { status: 500 }
    );
  }
}
