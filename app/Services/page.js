'use client';
import { useState, useEffect } from 'react';
import Image from 'next/image';
import { Search, Calendar, Clock, Briefcase } from 'lucide-react';
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import { useRouter } from 'next/navigation';
import Loader from '@/components/Loader';
import { cachedFetch } from '@/app/lib/apiCache';

// ── Service Card ────────────────────────────────────────────────────────────
const ServiceCard = ({ service }) => {
    if (!service.image && !service.text) return null;
    return (
        <div className="group rounded-xl overflow-hidden border border-gray-100 hover:border-emerald-200 hover:shadow-lg transition-all duration-300 bg-white flex flex-col">
            {service.image?.url && (
                <div className="w-full aspect-video overflow-hidden">
                    <Image
                        src={service.image.url}
                        alt={service.text || 'Hospital Service'}
                        width={600}
                        height={338}
                        unoptimized
                        className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                    />
                </div>
            )}
            {service.text && (
                <div className="px-4 py-3 flex items-center justify-between">
                    <h3 className="text-gray-800 font-semibold text-sm leading-snug group-hover:text-emerald-600 transition-colors">
                        {service.text}
                    </h3>
                    <svg className="w-4 h-4 text-emerald-500 shrink-0 ml-2 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                    </svg>
                </div>
            )}
        </div>
    );
};

// ── Doctor Card ─────────────────────────────────────────────────────────────
const DoctorCard = ({ doctor }) => (
    <div className="group bg-white rounded-xl border border-gray-100 hover:border-emerald-200 hover:shadow-lg transition-all duration-300 overflow-hidden flex flex-col">
        {/* Card header */}
        <div className="flex items-center gap-4 p-5 bg-emerald-50/60 border-b border-emerald-100">
            <div className="relative h-16 w-16 rounded-full border-2 border-emerald-500 shrink-0">
                <div className="relative w-full h-full rounded-full overflow-hidden">
                    <Image
                        src={doctor.profilePicture}
                        alt={doctor.name}
                        fill
                        sizes="64px"
                        className="object-cover"
                    />
                </div>
                {doctor.isActive && (
                    <span className="absolute bottom-0 right-0 w-4 h-4 bg-green-500 border-2 border-white rounded-full z-10" title="Active in chamber"></span>
                )}
            </div>
            <div className="min-w-0">
                <h3 className="text-base font-bold text-gray-900 truncate">{doctor.name}</h3>
                <p className="text-emerald-600 font-semibold text-sm truncate mb-1">{doctor.specialization}</p>
                {doctor.isActive && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-green-100 text-green-700 border border-green-200">
                        <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></span>
                        Active in Chamber
                    </span>
                )}
            </div>
        </div>
        {/* Card body */}
        <div className="p-4 flex-1 flex flex-col gap-2.5 text-sm text-gray-600">
            <div className="flex items-center gap-2">
                <Briefcase className="h-4 w-4 text-emerald-500 shrink-0" />
                <span>{doctor.experience} yrs experience</span>
            </div>
            <div className="flex items-start gap-2">
                <Calendar className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>{doctor.availability.days.join(', ')}</span>
            </div>
            <div className="flex items-start gap-2">
                <Clock className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span className="text-xs leading-relaxed">{doctor.availability.timeSlots.join(' · ')}</span>
            </div>
        </div>
    </div>
);

// ── Section label (reusable) ─────────────────────────────────────────────────
const SectionLabel = ({ eyebrow, title }) => (
    <div className="mb-8 border-l-4 border-emerald-500 pl-4">
        <p className="text-emerald-600 font-semibold text-[11px] tracking-widest uppercase mb-0.5">{eyebrow}</p>
        <h2 className="text-xl md:text-2xl font-bold text-gray-900">{title}</h2>
    </div>
);

// ── Main Page ────────────────────────────────────────────────────────────────
export default function HospitalServicesPage() {
    const { hospCode, isLoading: hospCodeLoading } = useHospCode();
    const router = useRouter();

    const [hospitalInfo, setHospitalInfo] = useState({ name: '', headline: '' });
    const [services, setServices] = useState([]);
    const [doctors, setDoctors] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [specializationFilter, setSpecializationFilter] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Redirect if no hospital selected
    useEffect(() => {
        if (hospCodeLoading) return;
        if (!hospCode) router.push('/hospitals');
    }, [hospCode, hospCodeLoading, router]);

    // Fetch data
    useEffect(() => {
        const fetchData = async () => {
            if (!hospCode) { setLoading(false); return; }
            try {
                setLoading(true);
                // ✅ Both calls use the shared in-memory cache (12-hour TTL).
                // The cache is invalidated automatically in useHospCode when
                // the user picks a different hospital on the /hospitals page.
                const [hospitalData, doctorsData] = await Promise.all([
                    cachedFetch(`/api/get-hospital/${hospCode}`),
                    cachedFetch(`/api/get-doctors/${hospCode}`),
                ]);
                if (hospitalData) {
                    const { landingPage, Hospitalname } = hospitalData;
                    setServices(landingPage?.services || []);
                    setHospitalInfo({
                        name: Hospitalname || 'Our Hospital',
                        headline: landingPage?.headline || 'Committed to Your Health',
                    });
                }
                if (Array.isArray(doctorsData)) setDoctors(doctorsData);
                setError(null);
            } catch (err) {
                const msg = err.message || 'Unknown error';
                setError(`Couldn't load page content. (${msg})`);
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
        return <Loader variant="fullpage" message="Loading Hospital Services..." submessage="Please wait while we fetch your information." />;
    }

    if (!hospCode) return null;

    if (error) {
        return (
            <div className="flex min-h-[60vh] items-center justify-center px-4">
                <div className="bg-white border border-red-100 rounded-2xl p-8 text-center max-w-md shadow-lg">
                    <div className="w-14 h-14 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
                        <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                    </div>
                    <h2 className="text-xl font-bold text-gray-900 mb-2">Something went wrong</h2>
                    <p className="text-gray-500 text-sm">{error}</p>
                </div>
            </div>
        );
    }

    // ── Render ────────────────────────────────────────────────────────────────
    return (
        <main className="bg-white min-h-screen font-sans">

            {/* ── Page Header ── */}
            <div className="bg-emerald-50/50 border-b border-emerald-100 px-4 sm:px-6 lg:px-8 py-10 md:py-14">
                <div className="max-w-4xl mx-auto text-center">
                    <p className="text-emerald-600 font-semibold text-[11px] tracking-widest uppercase mb-2">
                        Welcome to {hospitalInfo.name}
                    </p>
                    <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 tracking-tight leading-snug">
                        {hospitalInfo.headline}
                    </h1>
                    <div className="mt-5 flex items-center justify-center gap-3">
                        <div className="h-px w-12 bg-emerald-200 rounded-full"></div>
                        <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                        <div className="h-px w-12 bg-emerald-200 rounded-full"></div>
                    </div>
                </div>
            </div>

            {/* ── Services ── */}
            {services.length > 0 && (
                <section className="py-12 md:py-16 bg-white">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                        <SectionLabel eyebrow="What We Offer" title="Our Services" />
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
                            {services.map((service, i) => (
                                <ServiceCard key={`service-${i}`} service={service} />
                            ))}
                        </div>
                    </div>
                </section>
            )}

            {/* ── Doctors ── */}
            <section className="py-12 md:py-16 bg-emerald-50/40 border-t border-emerald-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <SectionLabel eyebrow="Medical Experts" title="Meet Our Doctors" />

                    {doctors.length === 0 ? (
                        <div className="text-center py-16">
                            <div className="w-16 h-16 bg-emerald-50 border border-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                <svg className="w-7 h-7 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                </svg>
                            </div>
                            <p className="text-gray-500 text-sm">No doctors added yet. Please check back soon.</p>
                        </div>
                    ) : (
                        <>
                            {/* Search & Filter */}
                            <div className="flex flex-col sm:flex-row gap-3 mb-8 max-w-2xl">
                                <div className="relative flex-1">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                    <input
                                        type="text"
                                        placeholder="Search by name or qualification…"
                                        className="w-full pl-10 pr-4 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 bg-white"
                                        value={searchTerm}
                                        onChange={e => setSearchTerm(e.target.value)}
                                    />
                                </div>
                                <select
                                    className="w-full sm:w-52 px-3 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 bg-white text-gray-700"
                                    value={specializationFilter}
                                    onChange={e => setSpecializationFilter(e.target.value)}
                                >
                                    <option value="">All Specializations</option>
                                    {specializations.map(spec => (
                                        <option key={spec} value={spec}>{spec}</option>
                                    ))}
                                </select>
                            </div>

                            {/* Doctor Grid */}
                            {filteredDoctors.length > 0 ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
                                    {filteredDoctors.map(doctor => (
                                        <DoctorCard key={doctor._id} doctor={doctor} />
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-12">
                                    <p className="text-gray-500 text-sm">No doctors match your search. Try a different filter.</p>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </section>

            {/* ── Empty state ── */}
            {services.length === 0 && doctors.length === 0 && (
                <div className="flex flex-col items-center justify-center py-24 px-4 text-center">
                    <div className="w-16 h-16 bg-emerald-50 border border-emerald-100 rounded-full flex items-center justify-center mb-4">
                        <svg className="w-7 h-7 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                        </svg>
                    </div>
                    <h2 className="text-lg font-semibold text-gray-800 mb-1">Content is being updated</h2>
                    <p className="text-gray-500 text-sm">Check back soon for our list of services and doctors.</p>
                </div>
            )}

        </main>
    );
}
