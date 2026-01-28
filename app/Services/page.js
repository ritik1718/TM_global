'use client'
import { useState, useEffect } from 'react';
import Image from 'next/image';
import axios from 'axios';
import { Search, Calendar, Clock, Phone, Briefcase, Loader2 } from 'lucide-react';
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import { useRouter } from 'next/navigation';

// --- Service Card Component ---
const ServiceCard = ({ service }) => {
    if (!service.image && !service.text) return null;
    return (
        <div className="bg-white rounded-xl shadow-md overflow-hidden transform hover:-translate-y-2 transition-transform duration-300 ease-in-out group border border-gray-100 h-full">
            {service.image?.url && (
                <div className="relative w-full h-56">
                    <Image
                        src={service.image.url}
                        alt={service.text || 'Hospital Service'}
                        layout="fill"
                        objectFit="cover"
                        unoptimized
                        className="group-hover:opacity-90 transition-opacity duration-300"
                    />
                </div>
            )}
            {service.text && (
                <div className="p-6">
                    <h3 className="text-lg font-semibold text-gray-800 leading-relaxed">
                        {service.text}
                    </h3>
                </div>
            )}
        </div>
    );
};

// --- Combined Main Page Component ---
export default function HospitalLandingPage() {
    const { hospCode, isLoading: hospCodeLoading } = useHospCode();
    const router = useRouter();

    // State for all data
    const [hospitalInfo, setHospitalInfo] = useState({ name: '', headline: ''});
    const [services, setServices] = useState([]);
    const [doctors, setDoctors] = useState([]);

    // State for filters
    const [searchTerm, setSearchTerm] = useState('');
    const [specializationFilter, setSpecializationFilter] = useState('');

    // UI state
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Hospital selection check
    useEffect(() => {
        if (hospCodeLoading) return;
        if (!hospCode) {
            router.push('/hospitals');
        }
    }, [hospCode, hospCodeLoading, router]);

    useEffect(() => {
        const fetchData = async () => {
            if (!hospCode) {
                setLoading(false);
                return;
            }

            try {
                setLoading(true);
                
                const hospitalApiUrl = `/api/get-hospital/${hospCode}`;
                const doctorsApiUrl = `/api/get-doctors/${hospCode}`;

                // Fetch all data concurrently
                const [hospitalResponse, doctorsResponse] = await Promise.all([
                    axios.get(hospitalApiUrl),
                    axios.get(doctorsApiUrl)
                ]);

                // Process hospital data
                if (hospitalResponse.data) {
                    const { landingPage, Hospitalname } = hospitalResponse.data;
                    setServices(landingPage?.services || []);
                    setHospitalInfo({
                        name: Hospitalname || 'Our Hospital',
                        headline: landingPage?.headline || 'Committed to Your Health'
                    });
                }

                // Process doctors data
                if (Array.isArray(doctorsResponse.data)) {
                    setDoctors(doctorsResponse.data);
                }
                
                setError(null);

            } catch (err) {
                console.error("Failed to fetch page data:", err);
                const message = err.response?.data?.message || err.message || "An unknown error occurred.";
                setError(`We couldn't load page content. Please try again later. (${message})`);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [hospCode]);

    // Derived state for filtering doctors
    const specializations = [...new Set(doctors.map(doctor => doctor.specialization))];

    const filteredDoctors = doctors.filter(doctor => {
        const matchesSearch = doctor.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                              doctor.qualification.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesSpecialization = specializationFilter === '' || doctor.specialization === specializationFilter;
        return matchesSearch && matchesSpecialization;
    });

    if (loading || hospCodeLoading) {
        return (
            <div className="flex flex-col justify-center items-center min-h-screen bg-gray-50">
                <Loader2 className="h-16 w-16 text-green-600 animate-spin mb-4" />
                <p className="text-xl text-gray-700">Loading Hospital Information...</p>
            </div>
        );
    }

    if (!hospCode) {
        return null; // Will redirect via useEffect
    }

    if (error) {
        return (
            <div className="flex justify-center items-center min-h-screen bg-white px-4">
                <div className="text-center p-8 bg-red-50 rounded-lg shadow-md">
                    <h1 className="text-2xl font-bold text-red-600 mb-2">An Error Occurred</h1>
                    <p className="text-gray-600">{error}</p>
                </div>
            </div>
        );
    }

    return (
        <main className="bg-gray-50">
            {/* --- Main Header Section --- */}
            <header className="bg-white shadow-sm">
                <div className="max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:px-8 text-center">
                    <h1 className="text-4xl font-extrabold text-gray-900 sm:text-5xl tracking-tight">
                        {hospitalInfo.headline}
                    </h1>
                    <p className="mt-4 max-w-2xl mx-auto text-xl text-green-700 font-semibold">
                       Welcome to {hospitalInfo.name}
                    </p>
                    <div className="mt-6 mx-auto w-24 h-1 bg-green-500 rounded"></div>
                </div>
            </header>
            
            {/* --- Services Section --- */}
            {services.length > 0 && (
                <section id="services" className="py-16 sm:py-20">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                        <div className="text-center mb-12">
                            <h2 className="text-3xl font-bold text-gray-900">Services We Offer</h2>
                            <p className="mt-3 text-lg text-gray-600">Dedicated care and advanced treatments tailored for you.</p>
                        </div>
                        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
                            {services.map((service, index) => (
                                <ServiceCard key={`service-${index}`} service={service} />
                            ))}
                        </div>
                    </div>
                </section>
            )}

            {/* --- Doctors Section --- */}
            <section id="doctors" className="py-16 sm:py-20 bg-white border-t">
                <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center mb-12">
                        <h2 className="text-3xl font-bold text-gray-900">Meet Our Medical Team</h2>
                        {doctors.length > 0 && <p className="mt-3 text-lg text-gray-600">Find the right specialist for your needs.</p>}
                    </div>
                    
                    {doctors.length === 0 ? (
                         <div className="text-center py-10">
                             <p className="text-gray-500 mt-2">The hospital has not added their doctors yet. Please check back soon.</p>
                         </div>
                    ) : (
                        <>
                            {/* Search and Filter Section */}
                            <div className="flex flex-col md:flex-row gap-4 mb-8 max-w-4xl mx-auto">
                                <div className="relative flex-1">
                                    <Search className="absolute inset-y-0 left-0 pl-3 h-full w-5 text-gray-400" />
                                    <input
                                        type="text"
                                        placeholder="Search by name or qualification..."
                                        className="pl-10 pr-4 py-2 w-full border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                    />
                                </div>
                                <div className="w-full md:w-64">
                                    <select
                                        className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                                        value={specializationFilter}
                                        onChange={(e) => setSpecializationFilter(e.target.value)}
                                    >
                                        <option value="">All Specializations</option>
                                        {specializations.map((spec) => (
                                            <option key={spec} value={spec}>{spec}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            
                            {/* Doctors Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {filteredDoctors.map((doctor) => (
                                    <div key={doctor._id} className="bg-white rounded-lg shadow-md overflow-hidden border border-gray-200 hover:shadow-xl hover:border-green-400 transition-all duration-300 flex flex-col">
                                        <div className="flex items-center p-4 bg-green-50">
                                            <div className="relative h-20 w-20 rounded-full overflow-hidden border-2 border-green-500 flex-shrink-0">
                                                <Image src={doctor.profilePicture} alt={doctor.name} fill sizes="80px" className="object-cover" />
                                            </div>
                                            <div className="ml-4">
                                                <h3 className="text-xl font-semibold text-gray-900">{doctor.name}</h3>
                                                <p className="text-green-700 font-medium">{doctor.specialization}</p>
                                                <p className="text-sm text-gray-600">{doctor.qualification}</p>
                                            </div>
                                        </div>
                                        <div className="p-4 flex-grow flex flex-col">
                                            <div className="space-y-3 flex-grow">
                                                <div className="flex items-center text-sm"><Briefcase className="h-4 w-4 text-gray-500 mr-2 flex-shrink-0" /><span className="text-gray-700">{doctor.experience} years experience</span></div>
                                                <div className="flex items-start text-sm"><Calendar className="h-4 w-4 text-gray-500 mr-2 mt-0.5 flex-shrink-0" /><div><p className="font-medium text-gray-800">Days:</p><p className="text-gray-600">{doctor.availability.days.join(', ')}</p></div></div>
                                                <div className="flex items-start text-sm"><Clock className="h-4 w-4 text-gray-500 mr-2 mt-0.5 flex-shrink-0" /><div><p className="font-medium text-gray-800">Time:</p><p className="text-gray-600">{doctor.availability.timeSlots.join(' | ')}</p></div></div>
                                            </div>
                                            <div className="mt-4 border-t pt-4">
                                                <div className="flex items-center text-sm"><Phone className="h-4 w-4 text-gray-500 mr-2" /><span className="text-gray-700">{doctor.phone}</span></div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Empty State for Filters */}
                            {filteredDoctors.length === 0 && (
                                <div className="text-center py-10">
                                    <p className="text-lg text-gray-600">No doctors found matching your criteria.</p>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </section>
            
            {/* --- Fallback for no content at all --- */}
            {services.length === 0 && doctors.length === 0 && (
                <div className="text-center py-20">
                    <h2 className="text-2xl font-semibold text-gray-700">Content is being updated</h2>
                    <p className="text-gray-500 mt-2">Please check back soon for our list of services and doctors.</p>
                </div>
            )}
        </main>
    );
}
