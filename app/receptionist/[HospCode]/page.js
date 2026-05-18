"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  Phone,
  User,
  Search,
  AlertCircle,
  Users,
  ConciergeBell,
  ShieldAlert,
  MapPin,
  Clock,
  ChevronRight,
  UserPlus,
  Check
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useHospCode } from "@/app/lib/hooks/useHospCode";
import Loader from "@/components/Loader";
import SubscriptionBanner from "@/components/SubscriptionBanner";
import { cachedFetch } from "@/app/lib/apiCache";

/**
 * Helper to format ISO dates to a clean, readable string
 */
const formatDate = (dateString) => {
  if (!dateString || dateString === "No Date") return "N/A";
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch (e) {
    return dateString;
  }
};

const StatusBadge = ({ status }) => {
  const statusMap = {
    Approved: { dot: "bg-emerald-500", text: "text-emerald-800", bg: "bg-emerald-100" },
    Pending: { dot: "bg-amber-500", text: "text-amber-800", bg: "bg-amber-100" },
    Cancelled: { dot: "bg-rose-500", text: "text-rose-800", bg: "bg-rose-100" },
    ALLDONE: { dot: "bg-blue-500", text: "text-blue-800", bg: "bg-blue-100" },
    Default: { dot: "bg-gray-400", text: "text-gray-700", bg: "bg-gray-100" }
  };
  const config = statusMap[status] || statusMap.Default;

  return (
    <div className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide shadow-sm ${config.bg} ${config.text}`}>
      <span className={`w-1.5 h-1.5 mr-1.5 rounded-full ${config.dot}`}></span>
      {status || "N/A"}
    </div>
  );
};

const PatientListItem = ({ patient }) => {
  const email = patient.email || "";

  const rawDate = patient.Pdate?.length > 0 ? patient.Pdate[patient.Pdate.length - 1] : "No Date";
  const formattedDate = formatDate(rawDate);
  const latestTime = patient.Ptime?.length > 0 ? patient.Ptime[patient.Ptime.length - 1] : "--:--";

  return (
    <div className="bg-white border border-gray-100 rounded-3xl p-4 sm:p-6 hover:shadow-xl hover:shadow-emerald-900/5 transition-all duration-300 group relative overflow-hidden mb-4 border-l-4 border-l-emerald-500">
      <div className="flex flex-col lg:flex-row lg:items-center gap-5 sm:gap-8">

        {/* Profile & Primary Info */}
        <div className="flex items-center gap-5 lg:w-1/3">
          <div className="relative flex-shrink-0">
            {patient.profilePicture ? (
              <img src={patient.profilePicture} className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border-2 border-emerald-100 shadow-sm" alt="" />
            ) : (
              <div className="w-14 h-14 sm:w-16 sm:h-16 bg-emerald-50 rounded-2xl flex items-center justify-center border-2 border-emerald-100 text-emerald-500 shadow-sm">
                <User size={24} />
              </div>
            )}
            <div className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white shadow-sm ${patient.gender?.toLowerCase() === 'male' ? 'bg-blue-500' : 'bg-pink-500'}`} title={patient.gender} />
          </div>

          <div className="flex-1 min-w-0">
            <h3 className="font-extrabold text-gray-900 text-base sm:text-lg truncate group-hover:text-emerald-600 transition-colors">
              {patient.name || "Unnamed Patient"}
            </h3>
            <p className="text-xs text-gray-500 font-medium truncate mb-2">
              {email}
            </p>
            <div className="flex items-center gap-2">
              <StatusBadge status={patient.appointmentStatus} />
              <span className="text-[9px] uppercase font-black text-gray-400 tracking-widest bg-gray-50 px-1.5 py-0.5 rounded-md">{patient.gender}</span>
            </div>
          </div>
        </div>

        {/* Essential Data Grid */}
        <div className="grid grid-cols-2 lg:flex lg:w-2/3 gap-6 border-t lg:border-t-0 lg:border-l pt-5 lg:pt-0 lg:pl-8 border-gray-50">

          <div className="space-y-1.5">
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Contact</p>
            <p className="text-sm font-bold text-gray-700 flex items-center gap-2">
              <div className="bg-emerald-50 p-1 rounded-md">
                <Phone size={12} className="text-emerald-600" />
              </div>
              {patient.phone || "N/A"}
            </p>
          </div>

          <div className="space-y-1.5">
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Location</p>
            <p className="text-sm font-bold text-gray-700 flex items-center gap-2">
              <div className="bg-orange-50 p-1 rounded-md">
                <MapPin size={12} className="text-orange-500" />
              </div>
              {patient.city || "N/A"}
            </p>
          </div>

          <div className="space-y-1.5 col-span-2 sm:col-span-1">
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Latest Appointment</p>
            <p className="text-sm font-extrabold text-emerald-700 flex items-center gap-2">
              <div className="bg-emerald-100/50 p-1 rounded-md">
                <Clock size={12} />
              </div>
              {formattedDate} <span className="text-gray-300 font-normal">@</span> {latestTime}
            </p>
          </div>
        </div>

        {/* Action Link */}
        <Link
          href={`/PatientDashboard/${encodeURIComponent(email)}`}
          className="lg:absolute lg:right-0 lg:top-0 lg:bottom-0 lg:w-14 bg-emerald-50 lg:bg-gray-50/50 flex items-center justify-center py-3 lg:py-0 rounded-2xl lg:rounded-none hover:bg-emerald-600 hover:text-white transition-all text-emerald-600 lg:text-gray-300 lg:border-l border-gray-50 group-hover:lg:text-emerald-400"
        >
          <span className="lg:hidden text-sm font-black uppercase tracking-wider mr-2">View Profile</span>
          <ChevronRight size={22} className="group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>

      {patient.allergy && (
        <div className="mt-4 pt-4 border-t border-dashed border-rose-100 flex items-center gap-2.5 text-[10px] font-black text-rose-600 uppercase tracking-widest bg-rose-50/30 -mx-6 px-6 py-2">
          <ShieldAlert size={14} className="animate-pulse" /> Critical Alert: {patient.allergy}
        </div>
      )}
    </div>
  );
};

export default function ReceptionistPage({ params }) {
  const { data: session, status: authStatus } = useSession();
  const { hospCode: contextHospCode, isLoading: hospCodeLoading } = useHospCode();
  const router = useRouter();

  const [paramHospCode, setParamHospCode] = useState('');
  const activeHospCode = contextHospCode || paramHospCode;

  const [patients, setPatients] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (params?.HospCode) {
      setParamHospCode(decodeURIComponent(params.HospCode));
    }
  }, [params]);

  useEffect(() => {
    if (authStatus === "unauthenticated") router.push("/");
  }, [authStatus, router]);

  useEffect(() => {
    if (authStatus === 'loading' || hospCodeLoading) return;
    if (!activeHospCode && authStatus === 'authenticated') {
      router.push('/hospitals');
    }
  }, [activeHospCode, hospCodeLoading, authStatus, router]);

  useEffect(() => {
    const checkSubscription = async () => {
      if (!activeHospCode) return;
      try {
        const res = await fetch(`/api/get-hospital/${activeHospCode}`);
        if (res.ok) {
          const data = await res.json();
          if (data.isSubscribed === false) {
            router.push('/subscription-expired');
          }
        }
      } catch (err) {
        console.error("Failed to check subscription status", err);
      }
    };
    checkSubscription();
  }, [activeHospCode, router]);

  useEffect(() => {
    const fetchPatients = async () => {
      if (!activeHospCode) return;

      try {
        setLoading(true);
        // Uses the 5-minute TTL memory cache
        const TTL_5MIN = 5 * 60 * 1000;
        const result = await cachedFetch(`/api/all-patients/${activeHospCode}`, {}, TTL_5MIN);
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
      (p.email?.toLowerCase() || "").includes(search)
    );
  });

  if (loading || hospCodeLoading) {
    return <Loader variant="fullpage" message="Loading Reception Dashboard..." submessage="Fetching patient records and schedules." />;
  }

  if (!activeHospCode) return null;

  return (
    <div className="min-h-screen bg-[#FDFDFD] pb-24 font-sans">
      <SubscriptionBanner />
      {/* Premium Sticky Header */}
      <div className="bg-white/80 backdrop-blur-xl border-b border-gray-100 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-5 sm:py-7">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="bg-emerald-600 shadow-lg shadow-emerald-200 p-3 rounded-[1.2rem] text-white rotate-3">
                <ConciergeBell size={28} />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-black text-gray-900 leading-none tracking-tight">Reception</h1>
                <p className="text-[10px] font-black text-emerald-600 uppercase tracking-[0.2em] mt-1.5">Center Management</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4 flex-1 max-w-3xl lg:justify-end">
              <div className="relative w-full sm:w-80 group">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-emerald-500 transition-colors" size={16} />
                <input
                  type="text"
                  placeholder="Search name, phone, or city..."
                  className="w-full pl-11 pr-4 py-3.5 bg-gray-50 border border-gray-100 rounded-[1.2rem] text-sm focus:ring-4 focus:ring-emerald-500/5 focus:bg-white focus:border-emerald-200 outline-none transition-all placeholder:text-gray-400 font-medium"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <Link
                href="/createPatient"
                className="w-full sm:w-auto flex items-center justify-center gap-2.5 bg-emerald-600 hover:bg-emerald-500 text-white px-7 py-3.5 rounded-[1.2rem] text-sm font-bold transition-all shadow-xl shadow-emerald-200 active:scale-[0.98]"
              >
                <UserPlus size={18} />
                <span>Register Patient</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-8 mt-10">
        {/* Stats Section with Glassmorphism */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-10">
          {[
            { label: 'Total Records', value: patients.length, icon: Users, color: 'text-gray-900', bg: 'bg-white' },
            { label: 'Approved', value: patients.filter(p => p.appointmentStatus === 'Approved').length, icon: Check, color: 'text-emerald-600', bg: 'bg-emerald-50/50' },
            { label: 'Male Patients', value: patients.filter(p => p.gender?.toLowerCase() === 'male').length, icon: User, color: 'text-blue-500', bg: 'bg-blue-50/30' },
            { label: 'Female Patients', value: patients.filter(p => p.gender?.toLowerCase() === 'female').length, icon: User, color: 'text-pink-500', bg: 'bg-pink-50/30' }
          ].map((stat, idx) => (
            <div key={idx} className={`${stat.bg} p-5 sm:p-6 rounded-[1.8rem] border border-gray-100 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group`}>
              <stat.icon className={`absolute -right-4 -bottom-4 w-20 h-20 opacity-[0.03] ${stat.color} group-hover:scale-110 transition-transform`} />
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">{stat.label}</p>
              <p className={`text-3xl font-black ${stat.color}`}>{stat.value}</p>
            </div>
          ))}
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between px-2 mb-2">
            <h2 className="text-sm font-black text-gray-400 uppercase tracking-widest">Patient Directory</h2>
            <p className="text-xs font-bold text-emerald-600">{filteredPatients.length} Results Found</p>
          </div>

          {filteredPatients.length > 0 ? (
            filteredPatients.map((patient) => (
              <PatientListItem key={patient._id} patient={patient} />
            ))
          ) : (
            <div className="text-center py-24 bg-gray-50/50 rounded-[2.5rem] border-2 border-dashed border-gray-100">
              <div className="bg-white w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-5 shadow-sm">
                <Search className="text-gray-300" size={32} />
              </div>
              <h3 className="text-gray-900 font-extrabold text-lg">No Results Found</h3>
              <p className="text-gray-400 text-sm mt-1">Try adjusting your search terms or filters.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
