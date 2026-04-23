// app/page.js
'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import Loader from '@/components/Loader';

const DEFAULT_IMAGES = {
    hero: 'https://cdn.usegalileo.ai/sdxl10/0336cf4d-c492-41f6-ba40-5bf20a8ff215.png',
    service: 'https://cdn.usegalileo.ai/sdxl10/844fd594-f07d-47c1-b818-6c813ba43c9d.png',
    achievement: 'https://cdn.usegalileo.ai/sdxl10/a34185ad-8650-4171-8f75-18f69ed9057f.png',
    testimonial: 'https://cdn.usegalileo.ai/sdxl10/563905a5-d725-4bfb-a0ea-0b434ad6510b.png',
};

const HealthCareHub = () => {
    const { hospCode, isLoading: hospCodeLoading } = useHospCode();
    const router = useRouter();
    const [hospitalData, setHospitalData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [isMounted, setIsMounted] = useState(false);
    const [redirecting, setRedirecting] = useState(false);

    useEffect(() => { setIsMounted(true); }, []);

    useEffect(() => {
        if (!isMounted || hospCodeLoading) return;
        if (!hospCode) {
            console.log('No hospCode found, redirecting...');
            setRedirecting(true);
            const timer = setTimeout(() => { router.push('/hospitals'); }, 1500);
            return () => clearTimeout(timer);
        }
    }, [hospCode, hospCodeLoading, router, isMounted]);

    useEffect(() => {
        if (!isMounted || hospCodeLoading || !hospCode || redirecting) return;
        const fetchHospitalData = async () => {
            try {
                setLoading(true);
                const encodedHospcode = encodeURIComponent(hospCode);
                const res = await fetch(`/api/get-hospital/${encodedHospcode}`, {
                    cache: 'no-store',
                    headers: { 'Content-Type': 'application/json' }
                });
                if (!res.ok) {
                    if (res.status === 404) throw new Error('Hospital not found');
                    throw new Error(`Failed to fetch: ${res.status}`);
                }
                const data = await res.json();
                if (!data || data.error) throw new Error(data.error || 'No data found');
                setHospitalData(data);
                setError(null);
            } catch (err) {
                console.error('Error fetching hospital data:', err);
                setError(err.message);
                setHospitalData({
                    Hospitalname: 'HealthCareHub',
                    localaddress: 'N/A', city: 'N/A', state: 'N/A', pinCode: 'N/A',
                    phone: 'N/A', email: 'N/A',
                    landingPage: {
                        headline: 'Welcome to HealthCareHub',
                        description: 'Select a hospital to continue.',
                        images: { landingImage: { url: DEFAULT_IMAGES.hero } },
                        services: [], achievements: [], testimonials: []
                    },
                });
            } finally {
                setLoading(false);
            }
        };
        fetchHospitalData();
    }, [hospCode, hospCodeLoading, isMounted, redirecting]);

    if (!isMounted) return null;

    if (hospCodeLoading || loading || redirecting) {
        return <Loader variant="fullpage" message={redirecting ? 'Redirecting to hospital selection...' : 'Loading hospital information...'} submessage="Please wait a moment." />;
    }

    if (error && !hospitalData) {
        return (
            <div className="flex min-h-screen items-center justify-center px-4 bg-white">
                <div className="bg-white p-8 md:p-12 rounded-3xl shadow-xl text-center max-w-lg border border-red-100">
                    <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-5">
                        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                    </div>
                    <h2 className="text-2xl font-bold text-gray-900 mb-2">Unable to Load Hospital</h2>
                    <p className="text-gray-500 mb-7 text-sm">{error}</p>
                    <button onClick={() => router.push('/hospitals')} className="px-7 py-3 bg-emerald-600 text-white rounded-full hover:bg-emerald-500 font-semibold text-sm transition-all active:scale-95">
                        Select Different Hospital
                    </button>
                </div>
            </div>
        );
    }

    const displayHospital = hospitalData || {};
    const landingPage = displayHospital.landingPage || {};
    const landingImages = landingPage.images || {};
    const mainLandingImageUrl = landingImages.landingImage?.url || DEFAULT_IMAGES.hero;
    const getImageUrl = (itemImage, defaultType) => itemImage?.url || DEFAULT_IMAGES[defaultType];
    const services = Array.isArray(landingPage.services) ? landingPage.services : [];
    const achievements = Array.isArray(landingPage.achievements) ? landingPage.achievements : [];
    const testimonials = Array.isArray(landingPage.testimonials) ? landingPage.testimonials : [];

    return (
        <div className="relative flex min-h-screen flex-col bg-white overflow-x-hidden font-sans">
            <div className="w-full">

                {/* ── Hero ── */}
                <div className="relative w-full overflow-hidden" style={{ height: 'clamp(320px, 50vw, 680px)' }}>
                    <img
                        src={mainLandingImageUrl}
                        alt={displayHospital.Hospitalname || 'Hospital'}
                        className="absolute inset-0 w-full h-full object-cover object-center"
                    />
                    {/* Left-to-right gradient — stronger on mobile so text is always readable */}
                    <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/50 to-black/10"></div>
                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent"></div>

                    {/* Text — pinned to bottom on all screens, center on md+ */}
                    <div className="absolute inset-0 flex items-end md:items-center px-5 sm:px-10 md:px-14 pb-10 md:pb-0">
                        <div className="max-w-2xl">
                            <h1 className="text-white text-2xl sm:text-4xl md:text-5xl font-bold tracking-tight leading-tight drop-shadow-lg mb-3">
                                {displayHospital.Hospitalname || 'Hospital Name'}
                            </h1>
                            <p className="text-white/75 text-xs sm:text-sm md:text-base font-normal mb-6 leading-relaxed max-w-lg line-clamp-3 md:line-clamp-none">
                                {landingPage.headline || 'Your health is our priority.'}
                                {landingPage.description && ` ${landingPage.description}`}
                            </p>
                            <Link href="/Register">
                                <button className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-medium text-sm px-6 py-2.5 rounded-full transition-all duration-200 shadow-lg shadow-emerald-900/30">
                                    Book an Appointment
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" /></svg>
                                </button>
                            </Link>
                        </div>
                    </div>
                </div>

                {/* ── Services ── */}
                {services.length > 0 && (
                    <section className="py-12 md:py-16 bg-white">
                        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                            <div className="mb-8 border-l-4 border-emerald-500 pl-4">
                                <p className="text-emerald-600 font-semibold text-[11px] tracking-widest uppercase mb-0.5">What We Offer</p>
                                <h2 className="text-xl md:text-2xl font-bold text-gray-900">Our Services</h2>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
                                {services.map((service, index) => (
                                    <div key={`service-${index}`} className="group rounded-xl overflow-hidden border border-gray-100 hover:border-emerald-200 hover:shadow-lg transition-all duration-300 bg-white">
                                        {/* 16:9 naturally — fills any screen width */}
                                        <div className="w-full aspect-video overflow-hidden">
                                            <img
                                                src={getImageUrl(service.image, 'service')}
                                                alt={service.text || `Service ${index + 1}`}
                                                className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                                            />
                                        </div>
                                        <div className="px-4 py-3 flex items-center justify-between">
                                            <h3 className="text-gray-800 font-semibold text-sm leading-snug group-hover:text-emerald-600 transition-colors">
                                                {service.text || `Service ${index + 1}`}
                                            </h3>
                                            <svg className="w-4 h-4 text-emerald-500 shrink-0 ml-2 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" /></svg>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>
                )}

                {/* ── Achievements ── */}
                {achievements.length > 0 && (
                    <section className="py-12 md:py-16 bg-emerald-50/40">
                        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                            <div className="mb-8 border-l-4 border-emerald-500 pl-4">
                                <p className="text-emerald-600 font-semibold text-[11px] tracking-widest uppercase mb-0.5">Milestones</p>
                                <h2 className="text-xl md:text-2xl font-bold text-gray-900">Our Achievements</h2>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
                                {achievements.map((achievement, index) => (
                                    // 4:3 ratio — slightly taller than video for portrait-friendly images
                                    <div key={`achievement-${index}`} className="group relative rounded-xl overflow-hidden aspect-[4/3] shadow-sm hover:shadow-md transition-shadow duration-300">
                                        <img
                                            src={getImageUrl(achievement.image, 'achievement')}
                                            alt={achievement.text || `Achievement ${index + 1}`}
                                            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                                        />
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/5 to-transparent"></div>
                                        <div className="absolute bottom-0 left-0 right-0 px-4 py-3">
                                            <div className="w-6 h-0.5 bg-emerald-400 mb-1.5 rounded-full"></div>
                                            <p className="text-white font-semibold text-sm leading-snug drop-shadow">
                                                {achievement.text || `Achievement ${index + 1}`}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>
                )}

                {/* ── Testimonials ── */}
                {testimonials.length > 0 && (
                    <section className="py-12 md:py-16 bg-white">
                        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                            <div className="mb-8 border-l-4 border-emerald-500 pl-4">
                                <p className="text-emerald-600 font-semibold text-[11px] tracking-widest uppercase mb-0.5">From Our Patients</p>
                                <h2 className="text-xl md:text-2xl font-bold text-gray-900">Patient Stories</h2>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
                                {testimonials.map((testimonial, index) => (
                                    <div key={`testimonial-${index}`} className="group rounded-xl overflow-hidden border border-gray-100 hover:border-emerald-200 hover:shadow-lg transition-all duration-300 bg-white flex flex-col">
                                        {/* 16:9 image top */}
                                        <div className="w-full aspect-video overflow-hidden">
                                            <img
                                                src={getImageUrl(testimonial.image, 'testimonial')}
                                                alt={`Patient story ${index + 1}`}
                                                className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                                            />
                                        </div>
                                        <div className="px-4 py-3 flex-1 flex flex-col justify-center">
                                            <svg className="w-5 h-5 text-emerald-300 mb-1.5" fill="currentColor" viewBox="0 0 24 24">
                                                <path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z" />
                                            </svg>
                                            <p className="text-gray-600 text-sm leading-relaxed italic">"{testimonial.text || `Testimonial ${index + 1}`}"</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>
                )}

                {/* ── Contact (minimal, no dark footer) ── */}
                <section className="py-12 md:py-16 bg-emerald-50/50 border-t border-emerald-100">
                    <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                        <div className="mb-7 border-l-4 border-emerald-500 pl-4">
                            <p className="text-emerald-600 font-semibold text-[11px] tracking-widest uppercase mb-0.5">Reach Us</p>
                            <h2 className="text-xl md:text-2xl font-bold text-gray-900">Contact Information</h2>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
                            <div className="flex items-start gap-3 bg-white rounded-xl border border-emerald-100 px-4 py-3.5">
                                <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0 mt-0.5">
                                    <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                                </div>
                                <div>
                                    <p className="text-[10px] font-semibold text-emerald-600 uppercase tracking-wider mb-0.5">Address</p>
                                    <p className="text-gray-700 text-sm leading-snug">{`${displayHospital.localaddress || 'N/A'}, ${displayHospital.city || 'N/A'}, ${displayHospital.state || 'N/A'} — ${displayHospital.pinCode || 'N/A'}`}</p>
                                </div>
                            </div>
                            {displayHospital.phone && displayHospital.phone !== 'N/A' && (
                                <div className="flex items-start gap-3 bg-white rounded-xl border border-emerald-100 px-4 py-3.5">
                                    <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0 mt-0.5">
                                        <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-semibold text-emerald-600 uppercase tracking-wider mb-0.5">Phone</p>
                                        <p className="text-gray-700 text-sm">{displayHospital.phone}</p>
                                    </div>
                                </div>
                            )}
                            <div className="flex items-start gap-3 bg-white rounded-xl border border-emerald-100 px-4 py-3.5">
                                <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0 mt-0.5">
                                    <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                                </div>
                                <div>
                                    <p className="text-[10px] font-semibold text-emerald-600 uppercase tracking-wider mb-0.5">Email</p>
                                    <p className="text-gray-700 text-sm">{displayHospital.email || 'N/A'}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

            </div>
        </div>
    );
};

export default HealthCareHub;
