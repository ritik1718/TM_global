"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
    Stethoscope,
    CalendarDays,
    Phone,
    User,
    Search,
    AlertCircle,
    Users,
} from "lucide-react";
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Loader from '@/components/Loader';
import SubscriptionBanner from '@/components/SubscriptionBanner';
import { cachedFetch } from '@/app/lib/apiCache';

/**
 * A badge to show the patient's appointment status with appropriate colors.
 */
const StatusBadge = ({ status }) => {
    let dotClass = "bg-gray-400";
    let textClass = "text-gray-600";
    let bgClass = "bg-gray-100";
    let borderClass = "border-gray-200";

    if (status === "Approved") {
        dotClass = "bg-emerald-500";
        textClass = "text-emerald-700";
        bgClass = "bg-emerald-50";
        borderClass = "border-emerald-200";
    } else if (status === "Not Approved") {
        dotClass = "bg-red-500";
        textClass = "text-red-700";
        bgClass = "bg-red-50";
        borderClass = "border-red-200";
    } else if (status === "Pending") {
        dotClass = "bg-amber-500";
        textClass = "text-amber-700";
        bgClass = "bg-amber-50";
        borderClass = "border-amber-200";
    }

    return (
        <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${bgClass} ${textClass} ${borderClass}`}>
            <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${dotClass}`} />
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
        setImgError(false);
    }, [patient.profilePicture]);

    if (patient.profilePicture && !imgError) {
        return (
            <img
                src={patient.profilePicture}
                alt={patient.name || "Patient"}
                className="flex-shrink-0 w-11 h-11 rounded-full object-cover border-2 border-indigo-100 shadow-sm"
                onError={() => setImgError(true)}
            />
        );
    }

    return (
        <div className="flex-shrink-0 w-11 h-11 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center border-2 border-indigo-100 shadow-sm">
            <User className="w-5 h-5" />
        </div>
    );
};

/**
 * A card component to display essential patient info.
 */
const PatientListItem = ({ patient }) => {
    const getFirst = (arr) => (Array.isArray(arr) && arr.length > 0 ? arr[0] : null);

    const rawDate = getFirst(patient.Pdate);
    const appointmentTime = getFirst(patient.Ptime);

    const formatDate = (dateStr) => {
        if (!dateStr) return null;
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return dateStr;
        return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    };

    const formattedDate = formatDate(rawDate);
    const appointment = formattedDate
        ? `${formattedDate}${appointmentTime ? ` at ${appointmentTime}` : ''}`
        : null;

    const email = patient.email || "";

    return (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-4 bg-white border border-gray-100 rounded-2xl shadow-sm hover:shadow-md hover:border-indigo-300 transition-all duration-200 gap-3">
            {/* Left Side: Patient Info */}
            <div className="flex items-center gap-3">
                <Link href={`/PatientDashboard/${encodeURIComponent(email)}`}>
                    <PatientAvatar patient={patient} />
                </Link>
                <div className="min-w-0">
                    <Link href={`/PatientDashboard/${encodeURIComponent(email)}`}>
                        <h2 className="font-bold text-gray-900 hover:text-indigo-600 transition-colors text-sm md:text-base truncate">
                            {patient.name || "Unnamed Patient"}
                        </h2>
                    </Link>
                    {patient.patientDR && (
                        <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                            <Stethoscope className="w-3 h-3 flex-shrink-0 text-indigo-600" />
                            <span className="truncate">{patient.patientDR}</span>
                        </p>
                    )}
                </div>
            </div>

            {/* Right Side: Contact & Status */}
            <div className="flex flex-wrap items-center gap-3 sm:gap-4 pl-14 sm:pl-0">
                <div className="flex items-center gap-1.5 text-xs text-gray-500">
                    <Phone className="w-3.5 h-3.5 flex-shrink-0 text-gray-400" />
                    <span>{patient.phone || "N/A"}</span>
                </div>
                {appointment && (
                    <div className="flex items-center gap-1.5 text-xs text-gray-500">
                        <CalendarDays className="w-3.5 h-3.5 flex-shrink-0 text-gray-400" />
                        <span>{appointment}</span>
                    </div>
                )}
                <StatusBadge status={patient.appointmentStatus} />
            </div>
        </div>
    );
};

/**
 * Main page component for the Pharmacist Dashboard.
 */
export default function PharmacistPage() {
    const { hospCode, isLoading: hospCodeLoading } = useHospCode();
    const { data: session, status: sessionStatus } = useSession();
    const router = useRouter();

    const [patients, setPatients] = useState([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(true);

    // Hospital and Role selection check
    useEffect(() => {
        if (hospCodeLoading || sessionStatus === 'loading') return;
        if (!hospCode) {
            router.push('/hospitals');
            return;
        }
        const userRole = session?.user?.role;
        if (!session || (userRole !== 'admin' && userRole !== 'pharmacist')) {
            router.push('/');
        }
    }, [hospCode, hospCodeLoading, session, sessionStatus, router]);

    // Subscription check
    useEffect(() => {
        const checkSubscription = async () => {
            if (!hospCode) return;
            try {
                const res = await fetch(`/api/get-hospital/${hospCode}`);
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
    }, [hospCode, router]);

    // Fetch patients
    useEffect(() => {
        if (!hospCode) {
            setLoading(false);
            return;
        }

        const fetchPatients = async () => {
            try {
                setLoading(true);
                setError(null);
                
                const TTL_5MIN = 5 * 60 * 1000;
                const result = await cachedFetch(`/api/all-patients/${hospCode}`, {}, TTL_5MIN);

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

    // Filter patients based on search term
    const filteredPatients = patients.filter(
        (patient) =>
            patient.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            patient.patientDR?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            patient.email?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    // --- Render: hospCode loading ---
    if (hospCodeLoading || sessionStatus === 'loading') {
        return <Loader variant="fullpage" message="Loading Dashboard..." submessage="Fetching your hospital data securely." />;
    }

    // Helper to render content based on state
    const renderContent = () => {
        if (loading) {
            return <Loader variant="section" message="Loading patients..." submessage="Fetching the patient list for this hospital." />;
        }

        if (error) {
            return (
                <div className="flex flex-col items-center justify-center py-16 text-center bg-red-50 border border-red-100 rounded-2xl">
                    <div className="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center mb-4">
                        <AlertCircle className="w-7 h-7 text-red-500" />
                    </div>
                    <p className="font-bold text-red-700 text-base">{error}</p>
                    <p className="text-sm text-gray-500 mt-1">Please try refreshing the page.</p>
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

        // No patients found
        return (
            <div className="flex flex-col items-center justify-center py-16 text-center border-2 border-dashed border-gray-200 rounded-2xl bg-gray-50/50">
                <div className="w-16 h-16 bg-indigo-50 rounded-full flex items-center justify-center mb-4">
                    <Users className="w-8 h-8 text-indigo-400" />
                </div>
                <p className="text-base font-bold text-gray-700">No Patients Found</p>
                <p className="text-sm text-gray-400 mt-1 max-w-xs">
                    {searchTerm
                        ? "No patients match your search query. Try a different term."
                        : "There are no patients listed for this hospital yet."}
                </p>
            </div>
        );
    };

    return (
        <div className="min-h-screen bg-gray-50 font-sans">
            <SubscriptionBanner />
            <div className="bg-white md:bg-gray-50 md:p-6 overflow-x-hidden">
                <div className="max-w-5xl mx-auto md:bg-white md:rounded-[2rem] md:shadow-sm md:border md:border-gray-100 p-5 md:p-8">

                    {/* --- Header --- */}
                    <div className="mb-6 md:mb-8 border-b border-gray-100 pb-4">
                        <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 tracking-tight">Pharmacist Dashboard</h1>
                        <p className="text-sm text-gray-500 mt-1">
                            View and manage all patients for{" "}
                            {hospCode && (
                                <span className="font-semibold text-indigo-600 font-mono">{hospCode}</span>
                            )}
                        </p>
                    </div>

                    {/* --- Stats Bar --- */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
                        <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-4">
                            <p className="text-xs font-semibold text-indigo-600 uppercase tracking-wide mb-1">Total Patients</p>
                            <p className="text-2xl font-extrabold text-gray-900">{patients.length}</p>
                        </div>
                        <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4">
                            <p className="text-xs font-semibold text-amber-600 uppercase tracking-wide mb-1">Pending</p>
                            <p className="text-2xl font-extrabold text-gray-900">
                                {patients.filter(p => p.appointmentStatus === 'Pending').length}
                            </p>
                        </div>
                        <div className="col-span-2 sm:col-span-1 bg-blue-50 border border-blue-100 rounded-2xl p-4">
                            <p className="text-xs font-semibold text-blue-600 uppercase tracking-wide mb-1">Search Results</p>
                            <p className="text-2xl font-extrabold text-gray-900">{filteredPatients.length}</p>
                        </div>
                    </div>

                    {/* --- Search Bar --- */}
                    <div className="relative mb-6">
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                            <Search className="h-4 w-4 text-gray-400" />
                        </div>
                        <input
                            type="text"
                            placeholder="Search by patient name, email, or doctor..."
                            className="w-full py-3.5 pl-11 pr-4 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white focus:border-indigo-600 transition-all placeholder-gray-400"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>

                    {/* --- Content Area --- */}
                    <div>
                        {renderContent()}
                    </div>
                </div>
            </div>
        </div>
    );
}
