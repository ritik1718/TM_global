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
  ConciergeBell,
  ShieldAlert,
  MapPin,
  Clock,
  ChevronRight,
  UserPlus
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useHospCode } from "@/app/lib/hooks/useHospCode";

/**
 * Helper to format ISO dates to a clean, readable string
 */
const formatDate = (dateString) => {
  if (!dateString || dateString === "No Date") return "N/A";
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch (e) {
    return dateString;
  }
};

const StatusBadge = ({ status }) => {
  const statusMap = {
    Approved: { dot: "bg-green-500", text: "text-green-800", bg: "bg-green-100" },
    Pending: { dot: "bg-yellow-500", text: "text-yellow-800", bg: "bg-yellow-100" },
    Cancelled: { dot: "bg-red-500", text: "text-red-800", bg: "bg-red-100" },
    Default: { dot: "bg-gray-400", text: "text-gray-700", bg: "bg-gray-100" }
  };
  const config = statusMap[status] || statusMap.Default;

  return (
    <div className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${config.bg} ${config.text}`}>
      <span className={`w-1.5 h-1.5 mr-1 rounded-full ${config.dot}`}></span>
      {status || "N/A"}
    </div>
  );
};

const PatientListItem = ({ patient }) => {
  const email = patient.email || "";
  
  // Extract latest appointment and format it
  const rawDate = patient.Pdate?.length > 0 ? patient.Pdate[patient.Pdate.length - 1] : "No Date";
  const formattedDate = formatDate(rawDate);
  const latestTime = patient.Ptime?.length > 0 ? patient.Ptime[patient.Ptime.length - 1] : "--:--";

  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-5 hover:shadow-md transition-all duration-200 group relative overflow-hidden mb-4">
      <div className="flex flex-col lg:flex-row lg:items-center gap-4 sm:gap-6">
        
        {/* Profile & Primary Info */}
        <div className="flex items-center gap-4 lg:w-1/3">
          <div className="relative flex-shrink-0">
            {patient.profilePicture ? (
              <img src={patient.profilePicture} className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl object-cover border-2 border-emerald-100" alt="" />
            ) : (
              <div className="w-12 h-12 sm:w-14 sm:h-14 bg-emerald-50 rounded-xl flex items-center justify-center border-2 border-emerald-100 text-emerald-600">
                <User size={20} />
              </div>
            )}
            <div className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-white ${patient.gender === 'male' ? 'bg-blue-500' : 'bg-pink-500'}`} />
          </div>
          
          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-gray-900 text-base sm:text-lg truncate group-hover:text-emerald-600 transition-colors">
              {patient.name || "Unnamed Patient"}
            </h3>
            <p className="text-xs text-gray-500 truncate max-w-[180px] sm:max-w-[200px]">
              {email}
            </p>
            <div className="flex items-center gap-2 mt-1.5">
              <StatusBadge status={patient.appointmentStatus} />
              <span className="text-[9px] uppercase font-black text-gray-400 tracking-wider">{patient.gender}</span>
            </div>
          </div>
        </div>

        {/* Essential Data Grid - Responsive 2 columns on mobile */}
        <div className="grid grid-cols-2 lg:flex lg:w-2/3 gap-4 border-t lg:border-t-0 lg:border-l pt-4 lg:pt-0 lg:pl-6 border-gray-100">
          
          <div className="space-y-1">
            <p className="text-[9px] font-bold text-gray-400 uppercase">Contact</p>
            <p className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
              <Phone size={12} className="text-emerald-500" /> {patient.phone || "N/A"}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-[9px] font-bold text-gray-400 uppercase">Doctor</p>
            <p className="text-xs font-semibold text-gray-700 flex items-center gap-1.5 truncate">
              <Stethoscope size={12} className="text-blue-500" /> {patient.patientDR?.split('@')[0] || "None"}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-[9px] font-bold text-gray-400 uppercase">Location</p>
            <p className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
              <MapPin size={12} className="text-red-400" /> {patient.city || "N/A"}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-[9px] font-bold text-gray-400 uppercase">Latest Appt.</p>
            <p className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
              <Clock size={12} /> {formattedDate} <span className="text-gray-300 mx-0.5">|</span> {latestTime}
            </p>
          </div>
        </div>

        {/* Action Link - Full width on mobile, side arrow on desktop */}
        <Link 
          href={`/PatientDashboard/${encodeURIComponent(email)}`}
          className="lg:absolute lg:right-0 lg:top-0 lg:bottom-0 lg:w-10 bg-emerald-50 lg:bg-gray-50 flex items-center justify-center py-2 lg:py-0 rounded-xl lg:rounded-none hover:bg-emerald-600 hover:text-white transition-all text-emerald-600 lg:text-gray-300 lg:border-l border-gray-100"
        >
          <span className="lg:hidden text-xs font-bold mr-1">View Full Profile</span>
          <ChevronRight size={18} />
        </Link>
      </div>

      {patient.allergy && (
        <div className="mt-3 pt-3 border-t border-dashed border-red-100 flex items-center gap-2 text-[10px] font-bold text-red-600 uppercase tracking-tight">
          <ShieldAlert size={12} /> Critical Allergy: {patient.allergy}
        </div>
      )}
    </div>
  );
};

export default function ReceptionistPage({ params }) {
  const { data: session, status: authStatus } = useSession();
  const { hospCode: contextHospCode, isLoading: hospCodeLoading } = useHospCode();
  const router = useRouter();

  // Extract HospCode from params
  const [paramHospCode, setParamHospCode] = useState('');

  // Use context hospCode if available, fallback to params
  const activeHospCode = contextHospCode || paramHospCode;

  const [patients, setPatients] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);

  // Extract HospCode from params
  useEffect(() => {
    if (params?.HospCode) {
      setParamHospCode(decodeURIComponent(params.HospCode));
    }
  }, [params]);

  useEffect(() => {
    if (authStatus === "unauthenticated") router.push("/");
  }, [authStatus, router]);

  // Hospital selection check
  useEffect(() => {
    if (authStatus === 'loading' || hospCodeLoading) return;
    if (!activeHospCode && authStatus === 'authenticated') {
      router.push('/hospitals');
    }
  }, [activeHospCode, hospCodeLoading, authStatus, router]);

  useEffect(() => {
    const fetchPatients = async () => {
      if (!activeHospCode) return;
      
      try {
        setLoading(true);
        const response = await fetch(`/api/all-patients/${activeHospCode}`, { cache: "no-store" });
        const result = await response.json();
        setPatients(result.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    if (authStatus === "authenticated" && activeHospCode) fetchPatients();
  }, [activeHospCode, authStatus]);

  const filteredPatients = patients.filter((p) => {
    const search = searchTerm.toLowerCase();
    return (
      (p.name?.toLowerCase() || "").includes(search) ||
      String(p.phone || "").includes(search) ||
      (p.city?.toLowerCase() || "").includes(search) ||
      (p.patientDR?.toLowerCase() || "").includes(search) ||
      (p.email?.toLowerCase() || "").includes(search)
    );
  });

  if (loading || hospCodeLoading) return (
    <div className="h-screen flex flex-col items-center justify-center gap-4 bg-white">
      <Loader2 className="animate-spin text-emerald-600" size={32} />
      <p className="text-gray-400 font-bold text-sm tracking-widest uppercase">Initializing Database</p>
    </div>
  );

  if (!activeHospCode) {
    return null; // Will redirect via useEffect
  }

  return (
    <div className="min-h-screen bg-[#F9FBFC] pb-20">
      {/* Sticky Header */}
      <div className="bg-white border-b border-gray-100 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="bg-emerald-600 p-2 sm:p-2.5 rounded-xl text-white">
                <ConciergeBell size={24} />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-black text-gray-900 leading-tight">Reception</h1>
                <p className="text-[9px] font-bold text-emerald-600 uppercase tracking-widest">Medical Management</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3 flex-1 max-w-2xl justify-end">
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                <input 
                  type="text" 
                  placeholder="Search records..."
                  className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500/10 outline-none"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <Link 
                href="/createPatient"
                className="w-full sm:w-auto flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-lg shadow-emerald-100"
              >
                <UserPlus size={16} />
                New Patient
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">
        {/* Responsive Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            <div className="bg-white p-3 rounded-2xl border border-gray-100 shadow-sm">
                <p className="text-[9px] font-bold text-gray-400 uppercase">Records</p>
                <p className="text-xl font-black text-gray-900">{patients.length}</p>
            </div>
            <div className="bg-white p-3 rounded-2xl border border-gray-100 shadow-sm">
                <p className="text-[9px] font-bold text-gray-400 uppercase">Approved</p>
                <p className="text-xl font-black text-emerald-600">{patients.filter(p => p.appointmentStatus === 'Approved').length}</p>
            </div>
            <div className="bg-white p-3 rounded-2xl border border-gray-100 shadow-sm">
                <p className="text-[9px] font-bold text-gray-400 uppercase">Male</p>
                <p className="text-xl font-black text-blue-500">{patients.filter(p => p.gender === 'male').length}</p>
            </div>
            <div className="bg-white p-3 rounded-2xl border border-gray-100 shadow-sm">
                <p className="text-[9px] font-bold text-gray-400 uppercase">Female</p>
                <p className="text-xl font-black text-pink-500">{patients.filter(p => p.gender === 'female').length}</p>
            </div>
        </div>

        <div className="space-y-3">
          {filteredPatients.length > 0 ? (
            filteredPatients.map((patient) => (
              <PatientListItem key={patient._id} patient={patient} />
            ))
          ) : (
            <div className="text-center py-16 bg-gray-50 rounded-3xl border-2 border-dashed border-gray-200">
              <Users className="mx-auto text-gray-300 mb-2" size={32} />
              <h3 className="text-gray-500 font-bold text-sm">No Patients Found</h3>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
