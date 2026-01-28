// app/page.js
'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useHospCode } from '@/app/lib/hooks/useHospCode';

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

    useEffect(() => {
        setIsMounted(true);
    }, []);

    useEffect(() => {
        if (!isMounted || hospCodeLoading) return;

        if (!hospCode) {
            console.log('No hospCode found, redirecting...');
            setRedirecting(true);
            
            const timer = setTimeout(() => {
                router.push('/hospitals');
            }, 1500);

            return () => clearTimeout(timer);
        }
    }, [hospCode, hospCodeLoading, router, isMounted]);

    useEffect(() => {
        if (!isMounted || hospCodeLoading || !hospCode || redirecting) {
            return;
        }

        const fetchHospitalData = async () => {
            try {
                setLoading(true);
                const encodedHospcode = encodeURIComponent(hospCode);
                const apiUrl = `/api/get-hospital/${encodedHospcode}`;
                
                const res = await fetch(apiUrl, {
                    cache: 'no-store',
                    headers: { 'Content-Type': 'application/json' }
                });

                if (!res.ok) {
                    if (res.status === 404) {
                        throw new Error('Hospital not found');
                    }
                    throw new Error(`Failed to fetch: ${res.status}`);
                }

                const data = await res.json();
                
                if (!data || data.error) {
                    throw new Error(data.error || 'No data found');
                }

                setHospitalData(data);
                setError(null);
            } catch (err) {
                console.error("Error fetching hospital data:", err);
                setError(err.message);
                
                setHospitalData({
                    Hospitalname: "HealthCareHub",
                    localaddress: "N/A", 
                    city: "N/A", 
                    state: "N/A", 
                    pinCode: "N/A",
                    phone: "N/A", 
                    email: "N/A",
                    landingPage: {
                        headline: "Welcome to HealthCareHub",
                        description: "Select a hospital to continue.",
                        images: { landingImage: { url: DEFAULT_IMAGES.hero } },
                        services: [],
                        achievements: [],
                        testimonials: []
                    },
                });
            } finally {
                setLoading(false);
            }
        };

        fetchHospitalData();
    }, [hospCode, hospCodeLoading, isMounted, redirecting]);

    if (!isMounted) {
        return null;
    }

    if (hospCodeLoading || loading || redirecting) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-emerald-50 to-green-50">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-emerald-600 mx-auto mb-4"></div>
                    <p className="text-xl text-gray-700 font-semibold">
                        {redirecting ? 'Redirecting to hospital selection...' : 'Loading hospital information...'}
                    </p>
                </div>
            </div>
        );
    }

    if (error && !hospitalData) {
        return (
            <div className="flex min-h-screen items-center justify-center px-4 bg-gradient-to-br from-red-50 to-orange-50">
                <div className="text-center max-w-md">
                    <div className="text-6xl mb-4">⚠️</div>
                    <h2 className="text-2xl font-bold text-red-600 mb-2">Unable to Load Hospital</h2>
                    <p className="text-gray-600 mb-6">{error}</p>
                    <button 
                        onClick={() => router.push('/hospitals')}
                        className="px-6 py-3 bg-emerald-600 text-white rounded-full hover:bg-emerald-700 transition-all font-semibold shadow-lg"
                    >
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
        <div className="relative flex min-h-screen flex-col bg-white overflow-x-hidden">
            <div className="w-full">
                <div className="relative">
                    <div
                        className="min-h-[300px] md:min-h-[520px] flex flex-col justify-end bg-cover bg-center p-6 md:p-12 gap-6"
                        style={{
                            backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.1), rgba(0, 0, 0, 0.4)), url("${mainLandingImageUrl}")`,
                        }}
                    >
                        <div className="container mx-auto">
                            <h1 
                                className="text-white text-3xl md:text-5xl font-black tracking-tight max-w-2xl"
                                style={{
                                    textShadow: '0 0 5px rgba(34, 197, 94, 0.3), 0 0 10px rgba(34, 197, 94, 0.2)'
                                }}
                            >
                                {displayHospital.Hospitalname || "Hospital Name"}
                            </h1>

                            <h2 className="text-white text-sm md:text-base mt-2 max-w-2xl">
                                {landingPage.headline || "Your trusted partner in healthcare."}
                                {landingPage.description && ` ${landingPage.description}`}
                            </h2>
                            
                            <Link href="/Register">
                                <button className="mt-6 h-12 px-8 bg-[#019863] text-white text-base font-bold rounded-full hover:bg-[#016844] transition-colors duration-300 w-full sm:w-72">
                                    Book an Appointment
                                </button>
                            </Link>
                        </div>
                    </div>
                </div>

                {services.length > 0 && (
                    <section className="py-12 md:py-16 bg-gray-50">
                        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                            <h2 className="text-2xl md:text-3xl font-bold text-center mb-8">Our Services</h2>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                                {services.map((service, index) => (
                                    <div key={`service-${index}`} className="flex flex-col gap-3">
                                        <div
                                            className="aspect-video bg-center bg-cover rounded-xl shadow-lg"
                                            style={{ backgroundImage: `url("${getImageUrl(service.image, 'service')}")` }}
                                        ></div>
                                        <div>
                                            <p className="text-lg font-medium text-gray-800">
                                                {service.text || `Service ${index + 1}`}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>
                )}

                {achievements.length > 0 && (
                    <section className="py-12 md:py-16">
                        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                            <h2 className="text-2xl md:text-3xl font-bold text-center mb-8">Our Achievements</h2>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                                {achievements.map((achievement, index) => (
                                    <div key={`achievement-${index}`} className="flex flex-col gap-3">
                                        <div
                                            className="aspect-video bg-center bg-cover rounded-xl shadow-lg"
                                            style={{ backgroundImage: `url("${getImageUrl(achievement.image, 'achievement')}")` }}
                                        ></div>
                                        <div>
                                            <p className="text-lg font-medium text-gray-800">
                                                {achievement.text || `Achievement ${index + 1}`}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>
                )}

                {testimonials.length > 0 && (
                    <section className="py-12 md:py-16 bg-gray-50">
                        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                            <h2 className="text-2xl md:text-3xl font-bold text-center mb-8">What Our Patients Say</h2>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                                {testimonials.map((testimonial, index) => (
                                    <div key={`testimonial-${index}`} className="flex flex-col gap-3">
                                        <div
                                            className="aspect-video bg-center bg-cover rounded-xl shadow-lg"
                                            style={{ backgroundImage: `url("${getImageUrl(testimonial.image, 'testimonial')}")` }}
                                        ></div>
                                        <div>
                                            <p className="text-lg font-medium text-gray-800">
                                                {testimonial.text || `Testimonial ${index + 1}`}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>
                )}

                <section className="py-12 md:py-16">
                    <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                        <h2 className="text-2xl md:text-3xl font-bold text-center mb-8">Contact Us</h2>
                        
                        <div className="flex flex-col md:flex-row flex-wrap gap-6 justify-center">
                            <div className="flex flex-col p-6 border border-gray-200 rounded-lg w-full md:w-auto text-center bg-white shadow-md">
                                <p className="text-xl md:text-2xl font-bold text-gray-800">
                                    {`${displayHospital.localaddress || 'N/A'}, ${displayHospital.city || 'N/A'}, ${displayHospital.state || 'N/A'} - ${displayHospital.pinCode || 'N/A'}`}
                                </p>
                                <p className="text-sm text-gray-600 mt-1 font-semibold">Address</p>
                            </div>
                            
                            <div className="flex flex-col p-6 border border-gray-200 rounded-lg w-full md:w-auto text-center bg-white shadow-md">
                                <p className="text-xl md:text-2xl font-bold text-gray-800">
                                    {displayHospital.phone || 'N/A'}
                                </p>
                                <p className="text-sm text-gray-600 mt-1 font-semibold">Phone</p>
                            </div>
                        </div>
                        
                        <div className="text-center mt-6">
                            <p className="text-base text-gray-600">
                                Email: {displayHospital.email || 'N/A'}
                            </p>
                            {landingPage.contact && (
                                <p className="text-base text-gray-600 mt-2">
                                    Additional Contact: {landingPage.contact}
                                </p>
                            )}
                        </div>
                    </div>
                </section>
            </div>
        </div>
    );
};

export default HealthCareHub;
