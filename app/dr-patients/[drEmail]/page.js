'use client';

import { useState, useEffect } from 'react';
import axios from 'axios';
import {
    Search, Phone, Mail, MapPin, Calendar,
    AlertCircle, Users, Activity, ChevronRight, Stethoscope
} from 'lucide-react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import Loader from '@/components/Loader';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const calculateAge = (dob) => {
    if (!dob) return null;
    const birth = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
    return age;
};

const statusConfig = {
    Approved:     { bg: 'bg-emerald-50',  text: 'text-emerald-700',  dot: 'bg-emerald-500',  border: 'border-emerald-100' },
    'Not Approved':{ bg: 'bg-orange-50',  text: 'text-orange-700',   dot: 'bg-orange-400',   border: 'border-orange-100' },
    CANCELED:     { bg: 'bg-red-50',      text: 'text-red-700',      dot: 'bg-red-500',      border: 'border-red-100'    },
    ALLDONE:      { bg: 'bg-blue-50',     text: 'text-blue-700',     dot: 'bg-blue-500',     border: 'border-blue-100'   },
};

// ─── Patient Card ─────────────────────────────────────────────────────────────
const PatientCard = ({ patient, hospCode }) => {
    const age = calculateAge(patient.dob);
    const sc = statusConfig[patient.appointmentStatus] || {
        bg: 'bg-gray-50', text: 'text-gray-600', dot: 'bg-gray-400', border: 'border-gray-100'
    };

    const latestDate = patient.Pdate?.length
        ? new Date(patient.Pdate.at(-1)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
        : null;
    const latestTime = patient.Ptime?.at(-1) || null;

    return (
        <div className="group bg-white border border-gray-100 rounded-2xl shadow-sm hover:shadow-lg hover:border-emerald-200 transition-all duration-300 overflow-hidden flex flex-col">

            {/* Top accent bar */}
            <div className="h-1 w-full bg-gradient-to-r from-emerald-400 to-emerald-600 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

            {/* Header: Avatar + Name */}
            <div className="p-5 flex items-center gap-4 border-b border-gray-50">
                <div className="relative shrink-0">
                    <div className="w-14 h-14 rounded-xl overflow-hidden border-2 border-emerald-100 bg-emerald-50 shadow-sm">
                        <img
                            src={patient.profilePicture || `https://ui-avatars.com/api/?name=${encodeURIComponent(patient.name || 'P')}&background=d1fae5&color=059669&bold=true`}
                            alt={patient.name}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                                e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(patient.name || 'P')}&background=d1fae5&color=059669&bold=true`;
                            }}
                        />
                    </div>
                    {/* Gender dot */}
                    <div className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white shadow-sm ${patient.gender?.toLowerCase() === 'male' ? 'bg-blue-400' : 'bg-pink-400'}`} />
                </div>

                <div className="flex-1 min-w-0">
                    <h3 className="font-extrabold text-gray-900 text-base truncate leading-tight group-hover:text-emerald-700 transition-colors">
                        {patient.name || 'Unknown Patient'}
                    </h3>
                    <p className="text-[11px] text-gray-400 font-semibold uppercase tracking-wider mt-0.5">
                        {patient.gender || '—'} {age ? `• ${age} yrs` : ''}
                    </p>
                </div>

                {/* Status badge */}
                <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-bold uppercase tracking-wide shrink-0 ${sc.bg} ${sc.text} ${sc.border}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${sc.dot}`} />
                    {patient.appointmentStatus || 'N/A'}
                </div>
            </div>

            {/* Body: Details */}
            <div className="p-5 flex-1 space-y-3">
                <div className="flex items-center gap-3 text-sm text-gray-600">
                    <div className="w-7 h-7 bg-gray-50 border border-gray-100 rounded-lg flex items-center justify-center shrink-0">
                        <Mail size={12} className="text-gray-400" />
                    </div>
                    <span className="truncate font-medium">{patient.email || 'N/A'}</span>
                </div>

                <div className="flex items-center gap-3 text-sm text-gray-600">
                    <div className="w-7 h-7 bg-gray-50 border border-gray-100 rounded-lg flex items-center justify-center shrink-0">
                        <Phone size={12} className="text-gray-400" />
                    </div>
                    <span className="font-medium">{patient.phone || 'N/A'}</span>
                </div>

                <div className="flex items-center gap-3 text-sm text-gray-600">
                    <div className="w-7 h-7 bg-gray-50 border border-gray-100 rounded-lg flex items-center justify-center shrink-0">
                        <MapPin size={12} className="text-gray-400" />
                    </div>
                    <span className="truncate font-medium">
                        {patient.localaddress ? `${patient.localaddress}, ${patient.city || ''}` : patient.city || 'N/A'}
                    </span>
                </div>

                {/* Appointment row */}
                {latestDate && (
                    <div className="flex items-center gap-3 text-sm">
                        <div className="w-7 h-7 bg-emerald-50 border border-emerald-100 rounded-lg flex items-center justify-center shrink-0">
                            <Calendar size={12} className="text-emerald-600" />
                        </div>
                        <span className="font-semibold text-emerald-700">
                            {latestDate}{latestTime ? ` · ${latestTime}` : ''}
                        </span>
                    </div>
                )}

                {/* Allergy pill */}
                {patient.allergy && (
                    <div className="flex items-center gap-2 mt-1">
                        <div className="w-7 h-7 bg-red-50 border border-red-100 rounded-lg flex items-center justify-center shrink-0">
                            <Activity size={12} className="text-red-500" />
                        </div>
                        <span className="text-xs font-bold text-red-600 truncate">{patient.allergy}</span>
                    </div>
                )}
            </div>

            {/* Footer CTA */}
            <div className="px-5 pb-5">
                <Link
                    href={`/PatientDashboard/${encodeURIComponent(patient.email)}`}
                    className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-gray-50 hover:bg-emerald-50 border border-gray-200 hover:border-emerald-200 text-gray-700 hover:text-emerald-700 text-sm font-bold transition-all group/btn"
                >
                    View Full Profile
                    <ChevronRight size={15} className="group-hover/btn:translate-x-0.5 transition-transform" />
                </Link>
            </div>
        </div>
    );
};

// ─── Stats Bar ────────────────────────────────────────────────────────────────
const StatsBar = ({ patients }) => {
    const total    = patients.length;
    const approved = patients.filter(p => p.appointmentStatus === 'Approved').length;
    const pending  = patients.filter(p => p.appointmentStatus === 'Not Approved').length;
    const done     = patients.filter(p => p.appointmentStatus === 'ALLDONE').length;

    const stats = [
        { label: 'Total',    value: total,    color: 'text-gray-900',    bg: 'bg-white',        border: 'border-gray-100' },
        { label: 'Approved', value: approved, color: 'text-emerald-700', bg: 'bg-emerald-50',   border: 'border-emerald-100' },
        { label: 'Pending',  value: pending,  color: 'text-orange-700',  bg: 'bg-orange-50',    border: 'border-orange-100' },
        { label: 'Done',     value: done,     color: 'text-blue-700',    bg: 'bg-blue-50',      border: 'border-blue-100' },
    ];

    return (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
            {stats.map(s => (
                <div key={s.label} className={`${s.bg} border ${s.border} rounded-2xl px-4 py-4`}>
                    <p className={`text-2xl font-black ${s.color}`}>{s.value}</p>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mt-0.5">{s.label}</p>
                </div>
            ))}
        </div>
    );
};

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function DoctorPatientsPage() {
    const { hospCode, isLoading: hospCodeLoading } = useHospCode();
    const { data: session, status } = useSession();
    const router = useRouter();

    const [patients, setPatients]     = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading]       = useState(true);
    const [error, setError]           = useState(null);
    const [doctorEmail, setDoctorEmail] = useState('');

    // Hospital guard
    useEffect(() => {
        if (status === 'loading' || hospCodeLoading) return;
        if (!hospCode && status === 'authenticated') router.push('/hospitals');
    }, [hospCode, hospCodeLoading, status, router]);

    // Auth guard
    useEffect(() => {
        if (status === 'unauthenticated') { router.push('/'); return; }
        if (status === 'authenticated' && session?.user?.role !== 'admin') { router.push('/'); }
    }, [status, session, router]);

    // Extract doctor email from URL
    useEffect(() => {
        try {
            const segments = window.location.pathname.split('/');
            const raw = segments[segments.length - 1];
            if (raw) {
                setDoctorEmail(decodeURIComponent(raw));
            } else {
                setError("Doctor's email could not be found in the URL.");
                setLoading(false);
            }
        } catch {
            setError("Could not read doctor's email from the URL.");
            setLoading(false);
        }
    }, []);

    // Fetch patients
    useEffect(() => {
        if (!doctorEmail || !hospCode) return;
        const fetch = async () => {
            try {
                setLoading(true);
                const res = await axios.get(
                    `/api/get-patients?HospCode=${hospCode}&doctorEmail=${encodeURIComponent(doctorEmail)}`
                );
                setPatients(Array.isArray(res.data?.data) ? res.data.data : []);
                setError(null);
            } catch (err) {
                if (err.response?.status === 404) {
                    setPatients([]);
                    setError(null);
                } else {
                    setError("We couldn't load the patient list. Please try again later.");
                }
            } finally {
                setLoading(false);
            }
        };
        fetch();
    }, [doctorEmail, hospCode]);

    const filtered = patients.filter(p => {
        const q = searchTerm.toLowerCase();
        return (
            p.name?.toLowerCase().includes(q) ||
            String(p.phone || '').includes(q) ||
            p.email?.toLowerCase().includes(q)
        );
    });

    // ── Loading ──
    if (loading || hospCodeLoading || status === 'loading') {
        return <Loader variant="fullpage" message="Loading Patient List…" submessage="Fetching all patients for this doctor." />;
    }

    // ── Error ──
    if (error) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
                <div className="bg-white border border-red-100 rounded-3xl p-8 max-w-md w-full text-center shadow-sm">
                    <div className="w-14 h-14 bg-red-50 border border-red-100 rounded-2xl flex items-center justify-center mx-auto mb-5">
                        <AlertCircle size={26} className="text-red-500" />
                    </div>
                    <h2 className="text-xl font-extrabold text-gray-900 mb-2">Something went wrong</h2>
                    <p className="text-gray-500 text-sm leading-relaxed mb-6">{error}</p>
                    <button
                        onClick={() => window.location.reload()}
                        className="w-full py-3 rounded-xl bg-gray-900 text-white font-bold text-sm hover:bg-gray-800 transition-all"
                    >
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    // ── No hospCode ──
    if (!hospCode) return null;

    return (
        <div className="min-h-screen bg-gray-50 font-sans">

            {/* ── Page Header ── */}
            <div className="bg-white border-b border-gray-100 px-4 py-6 md:py-8">
                <div className="max-w-6xl mx-auto">
                    {/* Breadcrumb */}
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">
                        Admin Panel / Doctor Patients
                    </p>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 bg-emerald-50 border border-emerald-100 rounded-2xl flex items-center justify-center shrink-0">
                                <Stethoscope size={22} className="text-emerald-600" />
                            </div>
                            <div>
                                <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 leading-tight">
                                    Doctor's Patients
                                </h1>
                                <p className="text-sm text-gray-500 mt-0.5 font-medium truncate max-w-xs md:max-w-lg">
                                    {doctorEmail}
                                </p>
                            </div>
                        </div>

                        {/* Patient count badge */}
                        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-100 rounded-full px-4 py-2 self-start sm:self-auto">
                            <Users size={15} className="text-emerald-600" />
                            <span className="text-sm font-bold text-emerald-700">
                                {patients.length} Patient{patients.length !== 1 ? 's' : ''}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Main Content ── */}
            <div className="max-w-6xl mx-auto px-4 py-8">

                {/* Stats */}
                {patients.length > 0 && <StatsBar patients={patients} />}

                {/* Search bar */}
                <div className="relative mb-8 max-w-lg">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <Search size={16} className="text-gray-400" />
                    </div>
                    <input
                        id="search-patient"
                        type="text"
                        placeholder="Search by name, phone, or email…"
                        className="w-full pl-11 pr-4 py-3.5 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 transition-all placeholder-gray-400 shadow-sm"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                    {searchTerm && (
                        <button
                            onClick={() => setSearchTerm('')}
                            className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-gray-600"
                        >
                            ✕
                        </button>
                    )}
                </div>

                {/* Results header */}
                {searchTerm && (
                    <p className="text-sm font-semibold text-gray-500 mb-4">
                        {filtered.length} result{filtered.length !== 1 ? 's' : ''} for&nbsp;
                        <span className="text-gray-900">"{searchTerm}"</span>
                    </p>
                )}

                {/* Grid / Empty state */}
                {filtered.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {filtered.map((patient) => (
                            <PatientCard key={patient._id} patient={patient} hospCode={hospCode} />
                        ))}
                    </div>
                ) : (
                    <div className="bg-white border-2 border-dashed border-gray-100 rounded-3xl py-20 flex flex-col items-center justify-center text-center px-6">
                        <div className="w-16 h-16 bg-gray-50 border border-gray-100 rounded-2xl flex items-center justify-center mb-5">
                            <Users size={28} className="text-gray-300" />
                        </div>
                        <h3 className="text-xl font-extrabold text-gray-700 mb-2">
                            {searchTerm ? 'No Matching Patients' : 'No Patients Yet'}
                        </h3>
                        <p className="text-gray-400 text-sm max-w-xs leading-relaxed">
                            {searchTerm
                                ? 'No patients match your search. Try a different name, phone, or email.'
                                : 'No approved patients were found for this doctor in the selected hospital.'}
                        </p>
                        {searchTerm && (
                            <button
                                onClick={() => setSearchTerm('')}
                                className="mt-6 px-5 py-2.5 rounded-xl bg-gray-900 text-white text-sm font-bold hover:bg-gray-800 transition-all"
                            >
                                Clear Search
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
