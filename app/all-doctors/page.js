'use client';
import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, Briefcase, Stethoscope, Clock, Calendar } from 'lucide-react';
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import Loader from '@/components/Loader';
import { cachedFetch } from '@/app/lib/apiCache';

// ── Doctor Card — mobile-app style with expandable accordion ────────────────
const DoctorCard = ({ doctor }) => {
    const [isExpanded, setIsExpanded] = useState(false);

    if (!doctor) return null;
    return (
        <div 
            className={`group bg-white rounded-2xl border ${isExpanded ? 'border-emerald-300 shadow-md' : 'border-gray-100 hover:border-emerald-200 hover:shadow-sm'} transition-all duration-300 overflow-hidden cursor-pointer`}
            onClick={() => setIsExpanded(!isExpanded)}
        >
            <div className="flex items-start gap-4 p-4 active:bg-gray-50/50">
                {/* Avatar */}
                <div className="relative h-16 w-16 shrink-0 mb-2 sm:mb-0">
                    <div className="relative w-full h-full rounded-2xl overflow-hidden border-2 border-emerald-100">
                        <Image
                            src={doctor.profilePicture || 'https://placehold.co/64x64/ECFDF5/059669?text=Dr'}
                            alt={`Dr. ${doctor.name}`}
                            fill
                            sizes="64px"
                            className="object-cover"
                            unoptimized
                        />
                    </div>
                    {doctor.isActive && (
                        <span className="absolute -bottom-1.5 -right-1.5 w-4 h-4 bg-green-500 border-2 border-white rounded-full z-10" title="Active in chamber"></span>
                    )}
                </div>

                {/* Info summary */}
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                        <p className="text-[11px] font-semibold text-emerald-600 uppercase tracking-widest truncate">
                            {doctor.specialization}
                        </p>
                        {doctor.isActive && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[8px] font-bold bg-green-100 text-green-700 border border-green-200 ml-auto shrink-0">
                                <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></span>
                                Active in Chamber
                            </span>
                        )}
                    </div>
                    <h3 className="text-base font-bold text-gray-900 leading-tight truncate">
                        {doctor.name}
                    </h3>
                    <p className="text-xs text-gray-500 truncate mt-0.5">{doctor.qualification}</p>

                    <div className="flex items-center gap-1.5 mt-2 overflow-hidden">
                        <span className="inline-flex items-center gap-1 text-[11px] text-gray-600 bg-gray-50 border border-gray-100 px-2 py-0.5 rounded-full whitespace-nowrap">
                            <Briefcase className="w-3 h-3 text-emerald-500 shrink-0" />
                            {doctor.experience} yrs
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] text-gray-600 bg-gray-50 border border-gray-100 px-2 py-0.5 rounded-full whitespace-nowrap truncate">
                            <Stethoscope className="w-3 h-3 text-emerald-500 shrink-0" />
                            <span className="truncate">
                                {doctor.availability?.days?.length > 0
                                    ? doctor.availability.days[0] + (doctor.availability.days.length > 1 ? '…' : '')
                                    : 'Available'}
                            </span>
                        </span>
                    </div>
                </div>

                {/* Action / Arrow */}
                <div className="shrink-0 flex flex-col items-end gap-3 self-center">
                    <div className="w-6 h-6 rounded-full bg-gray-50 flex items-center justify-center text-gray-400 group-hover:text-emerald-500 group-hover:bg-emerald-50 transition-colors">
                        <svg className={`w-4 h-4 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                    </div>
                </div>
            </div>

            {/* Expanded Details */}
            <div className={`transition-all duration-300 ease-in-out ${isExpanded ? 'max-h-96 opacity-100 border-t border-emerald-50' : 'max-h-0 opacity-0 overflow-hidden'}`}>
                <div className="p-4 bg-gray-50/50 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                        <div className="bg-white p-3 rounded-xl border border-gray-100">
                            <p className="text-[10px] font-semibold text-emerald-600 uppercase tracking-wider mb-1">Phone</p>
                            <p className="text-xs text-gray-800 font-medium truncate">{doctor.phone || 'N/A'}</p>
                        </div>
                        <div className="bg-white p-3 rounded-xl border border-gray-100">
                            <p className="text-[10px] font-semibold text-emerald-600 uppercase tracking-wider mb-1">Email</p>
                            <p className="text-xs text-gray-800 font-medium truncate">{doctor.email || 'N/A'}</p>
                        </div>
                    </div>
                    
                    <div className="bg-white p-3 rounded-xl border border-gray-100">
                        <p className="text-[10px] font-semibold text-emerald-600 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                            <Calendar className="w-3 h-3" /> Schedule
                        </p>
                        <p className="text-xs text-gray-700 font-medium mb-1">{doctor.availability?.days?.join(', ') || 'Contact for days'}</p>
                        <p className="text-xs text-gray-500 flex items-center gap-1.5">
                           <Clock className="w-3 h-3 text-gray-400" />
                           {doctor.availability?.timeSlots?.join(' | ') || 'Contact for timings'}
                        </p>
                    </div>

                    <div className="pt-2">
                        <Link href={`/Register?doctorId=${doctor._id}`} className="block w-full text-center bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold py-2.5 rounded-xl transition-all active:scale-[0.98] shadow-sm">
                            Book Appointment Now
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
};

// ── Main Page ────────────────────────────────────────────────────────────────
export default function AllDoctorsPage() {
    const { hospCode, isLoading: hospCodeLoading } = useHospCode();
    const router = useRouter();

    const [doctors, setDoctors] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [specializationFilter, setSpecializationFilter] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (hospCodeLoading) return;
        if (!hospCode) router.push('/hospitals');
    }, [hospCode, hospCodeLoading, router]);

    useEffect(() => {
        if (!hospCode) return;
        const fetchData = async () => {
            try {
                setLoading(true);
                // ✅ Shared 12-hour cache — same entry used by Services page.
                // Invalidated automatically when user switches hospital.
                const data = await cachedFetch(`/api/get-doctors/${hospCode}`);
                if (Array.isArray(data)) setDoctors(data);
                setError(null);
            } catch (err) {
                setError(`Couldn't load doctors. (${err.message || 'Unknown error'})`);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [hospCode]);

    // Derived
    const specializations = [...new Set(doctors.map(d => d.specialization))];
    const filteredDoctors = doctors.filter(d => {
        const q = searchTerm.toLowerCase();
        return (
            (d.name.toLowerCase().includes(q) || d.qualification.toLowerCase().includes(q)) &&
            (specializationFilter === '' || d.specialization === specializationFilter)
        );
    });

    // ── States ───────────────────────────────────────────────────────────────
    if (loading || hospCodeLoading) {
        return <Loader variant="fullpage" message="Loading Medical Team…" submessage="Fetching our expert doctors for you." />;
    }

    if (!hospCode) return null;

    if (error) {
        return (
            <div className="flex min-h-[60vh] items-center justify-center px-4">
                <div className="bg-white border border-red-100 rounded-2xl p-8 text-center max-w-sm shadow-sm">
                    <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
                        <svg className="w-6 h-6 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                    </div>
                    <h2 className="text-lg font-bold text-gray-900 mb-1">Couldn't load doctors</h2>
                    <p className="text-gray-500 text-sm">{error}</p>
                </div>
            </div>
        );
    }

    // ── Render ────────────────────────────────────────────────────────────────
    return (
        <main className="bg-white min-h-screen font-sans">

            {/* ── Page header ── */}
            <div className="bg-emerald-50/40 border-b border-emerald-100 pb-5 pt-6 md:pt-8">
                <div className="max-w-3xl mx-auto px-5 text-center">
                    <p className="inline-block border border-emerald-200 bg-white/60 text-emerald-600 font-semibold text-[10px] px-2.5 py-0.5 rounded-full tracking-widest uppercase mb-2">
                        Our Team
                    </p>
                    <h1 className="text-4xl md:text-5xl font-extrabold text-gray-900 leading-tight tracking-tight mb-4">
                        Medical Experts
                    </h1>
                    <p className="text-gray-500 text-sm md:text-base max-w-lg mx-auto leading-relaxed">
                        {doctors.length > 0 ? `We have ${doctors.length} specialist${doctors.length !== 1 ? 's' : ''} available to provide top-quality healthcare for you.` : 'Expert specialists dedicated to your well-being'}
                    </p>
                </div>
            </div>

            {/* ── Sticky search + filter bar ── */}
            <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-sm border-b border-gray-100 px-4 py-3 shadow-sm">
                <div className="max-w-3xl mx-auto flex flex-col gap-3">

                    {/* Search input */}
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                        <input
                            type="text"
                            placeholder="Search by name or qualification…"
                            className="w-full pl-9 pr-4 py-2.5 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 focus:bg-white transition-colors"
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                        />
                        {searchTerm && (
                            <button
                                onClick={() => setSearchTerm('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                            >
                                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                                </svg>
                            </button>
                        )}
                    </div>

                    {/* Specialization pills — horizontal scroll on mobile */}
                    {specializations.length > 0 && (
                        <div className="flex gap-2 overflow-x-auto pb-0.5 scrollbar-none -mx-1 px-1">
                            <button
                                onClick={() => setSpecializationFilter('')}
                                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all border ${
                                    specializationFilter === ''
                                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                        : 'bg-white text-gray-600 border-gray-200 hover:border-emerald-300'
                                }`}
                            >
                                All
                            </button>
                            {specializations.map(spec => (
                                <button
                                    key={spec}
                                    onClick={() => setSpecializationFilter(spec === specializationFilter ? '' : spec)}
                                    className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all border whitespace-nowrap ${
                                        specializationFilter === spec
                                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                            : 'bg-white text-gray-600 border-gray-200 hover:border-emerald-300'
                                    }`}
                                >
                                    {spec}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* ── Doctors list ── */}
            <div className="max-w-3xl mx-auto px-4 py-5">

                {/* Result count */}
                {(searchTerm || specializationFilter) && (
                    <p className="text-xs text-gray-400 mb-4 font-medium">
                        {filteredDoctors.length} result{filteredDoctors.length !== 1 ? 's' : ''} found
                    </p>
                )}

                {filteredDoctors.length > 0 ? (
                    <div className="flex flex-col gap-3">
                        {filteredDoctors.map(doctor => (
                            <DoctorCard key={doctor._id} doctor={doctor} />
                        ))}
                    </div>
                ) : doctors.length === 0 ? (
                    /* No doctors at all */
                    <div className="flex flex-col items-center justify-center py-20 text-center">
                        <div className="w-16 h-16 bg-emerald-50 border border-emerald-100 rounded-full flex items-center justify-center mb-4">
                            <Stethoscope className="w-7 h-7 text-emerald-400" />
                        </div>
                        <h3 className="text-base font-semibold text-gray-800 mb-1">No doctors yet</h3>
                        <p className="text-sm text-gray-400">The hospital hasn't added their team yet. Check back soon.</p>
                    </div>
                ) : (
                    /* Filter has no results */
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                        <div className="w-14 h-14 bg-gray-50 border border-gray-100 rounded-full flex items-center justify-center mb-3">
                            <Search className="w-6 h-6 text-gray-300" />
                        </div>
                        <h3 className="text-base font-semibold text-gray-800 mb-1">No matches found</h3>
                        <p className="text-sm text-gray-400">Try adjusting your search or filter.</p>
                        <button
                            onClick={() => { setSearchTerm(''); setSpecializationFilter(''); }}
                            className="mt-4 text-sm font-semibold text-emerald-600 hover:text-emerald-700"
                        >
                            Clear filters
                        </button>
                    </div>
                )}
            </div>

        </main>
    );
}
