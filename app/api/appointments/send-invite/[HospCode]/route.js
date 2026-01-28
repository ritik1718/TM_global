import { NextResponse } from "next/server";
import { connectdb } from "@/database/db";
import HospitalData from "@/models/HospitalData";
import { createEventWithServiceAccount } from "@/app/lib/calendar";

connectdb();

export async function POST(req, { params }) {
  const { HospCode } = params;

  try {
    const { patientEmail } = await req.json();

    if (!patientEmail) {
      return NextResponse.json(
        { error: "Patient email is required." },
        { status: 400 }
      );
    }

    const hospital = await HospitalData.findOne({ HospCode }).populate("customers");
    if (!hospital) {
      return NextResponse.json({ error: "Hospital not found." }, { status: 404 });
    }

    const patient = hospital.customers.find(cust => cust.email === patientEmail);
    if (!patient) {
      return NextResponse.json({ error: "Patient not found in this hospital." }, { status: 404 });
    }

    const latestDate = patient.Pdate?.[patient.Pdate.length - 1];
    const latestTime = patient.Ptime?.[patient.Ptime.length - 1];

    if (!latestDate || !latestTime) {
      return NextResponse.json(
        { error: "No appointment scheduled for this patient." },
        { status: 400 }
      );
    }

    // --- Parse time ---
    const [hours, minutes, seconds] = latestTime.split(":").map(Number);
    const startTime = new Date(latestDate);
    startTime.setHours(hours, minutes, seconds || 0, 0);
    const endTime = new Date(startTime.getTime() + 30 * 60000);

    // --- Google Calendar invite ---
    await createEventWithServiceAccount({
      title: `Appointment for ${patient.name}`,
      startTime: startTime.toISOString(),
      endTime: endTime.toISOString(),
      patientEmail: patient.email,
    });

    return NextResponse.json(
      { message: `Calendar invitation sent successfully to ${patient.email}!` },
      { status: 200 }
    );

  } catch (error) {
    console.error("❌ Failed to send calendar invite:", error);
    return NextResponse.json(
      { error: "Failed to send invitation.", details: error.message },
      { status: 500 }
    );
  }
}
