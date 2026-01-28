"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Stethoscope,
  CalendarDays,
  Phone,
  User,
  Search,
  Loader2,
  AlertCircle,
  Users,
} from "lucide-react";
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import { useRouter } from 'next/navigation';

/**
 * A badge to show the patient's appointment status with appropriate colors.
 */
const StatusBadge = ({ status }) => {
  let dotClass = "bg-gray-400";
  let textClass = "text-gray-700";
  let bgClass = "bg-gray-100";

  if (status === "Approved") {
    dotClass = "bg-green-500";
    textClass = "text-green-800";
    bgClass = "bg-green-100";
  } else if (status === "Not Approved") {
    dotClass = "bg-red-500";
    textClass = "text-red-800";
    bgClass = "bg-red-100";
  } else if (status === "Pending") {
    dotClass = "bg-yellow-500";
    textClass = "text-yellow-800";
    bgClass = "bg-yellow-100";
  }

  return (
    <div
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${bgClass} ${textClass}`}
    >
      <span className={`w-2 h-2 mr-1.5 rounded-full ${dotClass}`}></span>
      {status || "N/A"}
    </div>
  );
};

/**
 * Displays the patient's avatar, falling back to a default icon.
 */
const PatientAvatar = ({ patient }) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false); // Reset error state if patient prop changes
  }, [patient.profilePicture]);

  if (patient.profilePicture && !imgError) {
    return (
      <img
        src={patient.profilePicture}
        alt={patient.name || "Patient"}
        className="flex-shrink-0 w-10 h-10 rounded-full object-cover"
        onError={() => setImgError(true)}
      />
    );
  }

  // Fallback to the default user icon
  return (
    <div className="flex-shrink-0 w-10 h-10 bg-green-100 text-green-600 rounded-full flex items-center justify-center">
      <User className="w-5 h-5" />
    </div>
  );
};

/**
 * A list item component to display essential patient info in a row.
 */
const PatientListItem = ({ patient }) => {
  // Helper to safely get the first date/time or "N/A"
  const getFirstAppointment = (arr) => (Array.isArray(arr) && arr.length > 0 ? arr[0] : "N/A");
  
  const appointmentDate = getFirstAppointment(patient.Pdate);
  const appointmentTime = getFirstAppointment(patient.Ptime);
  const appointment = appointmentDate === "N/A" ? "No upcoming appointment" : `${appointmentDate} at ${appointmentTime}`;

  // Get email for the link, ensure it's a string
  const email = patient.email || "";

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors duration-150">
      {/* Left Side: Patient Info */}
      <div className="flex items-center gap-3 mb-3 sm:mb-0">
        <Link href={`/PatientDashboard/${encodeURIComponent(email)}`}>
          <PatientAvatar patient={patient} />
        </Link>
        <div>
          <Link href={`/PatientDashboard/${encodeURIComponent(email)}`}>
            <h2 className="font-semibold text-gray-900 hover:underline hover:text-emerald-700 transition-colors">
              {patient.name || "Unnamed Patient"}
            </h2>
          </Link>
          <p className="text-sm text-gray-500 flex items-center">
            <Stethoscope className="w-3.5 h-3.5 mr-1.5 flex-shrink-0" />
            {patient.patientDR || "No doctor assigned"}
          </p>
        </div>
      </div>

      {/* Right Side: Contact & Status */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:gap-6 space-y-2 sm:space-y-0">
        <div className="flex items-center text-sm text-gray-600">
          <Phone className="w-4 h-4 mr-2 flex-shrink-0 text-gray-400" />
          {patient.phone || "N/A"}
        </div>
        <div className="flex items-center text-sm text-gray-600">
          <CalendarDays className="w-4 h-4 mr-2 flex-shrink-0 text-gray-400" />
          {appointment}
        </div>
        <StatusBadge status={patient.appointmentStatus} />
      </div>
    </div>
  );
};

/**
 * Main page component for the Technician Dashboard.
 */
export default function TechnicianPage() {
  const { hospCode, isLoading: hospCodeLoading } = useHospCode();
  const router = useRouter();
  const [patients, setPatients] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  // Hospital selection check
  useEffect(() => {
    if (hospCodeLoading) return;
    if (!hospCode) {
      router.push('/hospitals');
    }
  }, [hospCode, hospCodeLoading, router]);

  useEffect(() => {
    if (!hospCode) {
      setLoading(false);
      return;
    }
    
    const fetchPatients = async () => {
      try {
        setLoading(true);
        setError(null); // Clear previous errors
        const response = await fetch(
          `/api/all-patients/${hospCode}`,
          { cache: "no-store" }
        );

        if (!response.ok) {
          throw new Error(`Server error: ${response.status}`);
        }

        let result;
        try {
          result = await response.json();
        } catch {
          throw new Error("Invalid JSON response from server");
        }

        if (Array.isArray(result.data)) {
          setPatients(result.data);
        } else {
          setError("Unexpected data structure received from API.");
        }
      } catch (err) {
        console.error(err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchPatients();
  }, [hospCode]);

  // Filter patients based on search term (name, email, or doctor ID)
  const filteredPatients = patients.filter(
    (patient) =>
      patient.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      patient.patientDR?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      patient.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Helper function to render content based on state
  const renderContent = () => {
    if (loading || hospCodeLoading) {
      return (
        <div className="flex justify-center items-center py-20">
          <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
          <p className="ml-3 text-gray-600">Loading patients...</p>
        </div>
      );
    }

    if (!hospCode) {
      return (
        <div className="flex flex-col items-center justify-center py-20 bg-yellow-50 border border-yellow-200 rounded-lg">
          <AlertCircle className="w-10 h-10 text-yellow-500" />
          <p className="mt-3 font-semibold text-yellow-700">No Hospital Selected</p>
          <p className="text-sm text-gray-600 mt-1">Please select a hospital to view patients.</p>
        </div>
      );
    }

    if (error) {
      return (
        <div className="flex flex-col items-center justify-center py-20 bg-red-50 border border-red-200 rounded-lg">
          <AlertCircle className="w-10 h-10 text-red-500" />
          <p className="mt-3 font-semibold text-red-700">{error}</p>
          <p className="text-sm text-gray-600 mt-1">Please try refreshing the page.</p>
        </div>
      );
    }

    if (filteredPatients.length > 0) {
      return (
        <div className="space-y-3">
          {filteredPatients.map((patient, index) => (
            <PatientListItem key={patient._id || index} patient={patient} />
          ))}
        </div>
      );
    }

    // No patients found (either from search or initially)
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center border-2 border-dashed border-gray-200 rounded-lg">
        <Users className="w-12 h-12 text-gray-400" />
        <p className="mt-3 text-lg font-semibold text-gray-700">
          No Patients Found
        </p>
        <p className="text-gray-500 text-sm">
          {searchTerm
            ? "No patients match your search query."
            : "There are no patients listed for this hospital yet."}
        </p>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-green-50 p-4 sm:p-8">
      <div className="max-w-5xl mx-auto bg-white rounded-2xl shadow-lg p-6 sm:p-8">
        <header className="mb-6">
          <h1 className="text-3xl font-bold text-emerald-700">
            Technician Dashboard
          </h1>
          {hospCode && (
            <p className="text-sm text-gray-600 mt-2">
              Hospital Code: <span className="font-mono font-semibold text-emerald-600">{hospCode}</span>
            </p>
          )}
        </header>

        {/* Search Bar */}
        <div className="relative mb-6">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-5 w-5 text-gray-400" />
          </div>
          <input
            type="text"
            placeholder="Search by patient name, email, or doctor's ID..."
            className="w-full p-3 pl-10 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Content Area */}
        <div>
          {renderContent()}
        </div>
      </div>
    </div>
  );
}
