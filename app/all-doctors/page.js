'use client';
import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { Search, Phone, Briefcase, Loader2, AlertCircle, Stethoscope } from 'lucide-react';
import { useHospCode } from '@/app/lib/hooks/useHospCode';

// --- Doctor Card Component ---
const DoctorCard = ({ doctor }) => {
    if (!doctor) return null;
    return (
        <div className="bg-white rounded-2xl shadow-lg overflow-hidden transform hover:-translate-y-2 transition-transform duration-300 ease-in-out group border border-gray-100 flex flex-col h-full">
            <div className="p-6 bg-green-50/50 text-center">
                <div className="relative h-32 w-32 rounded-full overflow-hidden border-4 border-white shadow-md mx-auto mb-4">
                    <Image 
                        src={doctor.profilePicture || 'https://placehold.co/128x128/EBF5F3/1C160C?text=Dr'} 
                        alt={`Photo of ${doctor.name}`} 
                        layout="fill" 
                        objectFit="cover"
                        unoptimized
                    />
                </div>
                <h3 className="text-xl font-bold text-gray-900">{doctor.name}</h3>
                <p className="text-green-700 font-semibold">{doctor.specialization}</p>
                <p className="text-sm text-gray-500 mt-1">{doctor.qualification}</p>
            </div>
            <div className="p-6 flex-grow flex flex-col">
                <div className="space-y-4 flex-grow">
                    <div className="flex items-center text-gray-700">
                        <Briefcase className="h-5 w-5 text-green-600 mr-3 flex-shrink-0" />
                        <span>{doctor.experience} years of experience</span>
                    </div>
                    <div className="flex items-center text-gray-700">
                        <Stethoscope className="h-5 w-5 text-green-600 mr-3 flex-shrink-0" />
                        <span>{doctor.specialization} Specialist</span>
                    </div>
                    <div className="flex items-center text-gray-700">
                        <Phone className="h-5 w-5 text-green-600 mr-3 flex-shrink-0" />
                        <span>{doctor.phone}</span>
                    </div>
                </div>
                <Link href={'/Register'}>
                    <button className="mt-6 w-full py-3 px-4 bg-green-600 text-white font-bold rounded-lg hover:bg-green-700 transition-colors duration-300">
                        Book Appointment
                    </button>
                </Link>
            </div>
        </div>
    );
};

// --- Main Page Component ---
export default function AllDoctorsPage() {
    const { hospCode, isLoading: hospCodeLoading } = useHospCode();
    const router = useRouter();
    
    // State for doctors and UI
    const [doctors, setDoctors] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [specializationFilter, setSpecializationFilter] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Check hospital selection
    useEffect(() => {
        if (hospCodeLoading) return;
        if (!hospCode) {
            router.push('/hospitals');
        }
    }, [hospCode, hospCodeLoading, router]);

    // Effect to fetch doctor data
    useEffect(() => {
        if (!hospCode) return; // Don't fetch if no hospCode
        
        const fetchData = async () => {
            try {
                setLoading(true);
                const doctorsApiUrl = `/api/get-doctors/${hospCode}`;
                
                const doctorsResponse = await axios.get(doctorsApiUrl);

                if (Array.isArray(doctorsResponse.data)) {
                    setDoctors(doctorsResponse.data);
                }
                setError(null);
            } catch (err) {
                console.error("Failed to fetch doctors data:", err);
                const message = err.response?.data?.message || err.message || "An unknown error occurred.";
                setError(`We couldn't load the doctor list. Please try again later. (${message})`);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [hospCode]);

    // Derived state for filtering
    const specializations = [...new Set(doctors.map(doctor => doctor.specialization))];

    const filteredDoctors = doctors.filter(doctor => {
        const searchInput = searchTerm.toLowerCase();
        const matchesSearch = doctor.name.toLowerCase().includes(searchInput) ||
                              doctor.qualification.toLowerCase().includes(searchInput);
        const matchesSpecialization = specializationFilter === '' || doctor.specialization === specializationFilter;
        return matchesSearch && matchesSpecialization;
    });

    // Loading state (including hospCode loading)
    if (loading || hospCodeLoading) {
        return (
            <div className="flex flex-col justify-center items-center min-h-screen bg-gray-50">
                <Loader2 className="h-16 w-16 text-green-600 animate-spin mb-4" />
                <p className="text-xl text-gray-700">Loading Our Medical Team...</p>
            </div>
        );
    }

    // No hospital selected
    if (!hospCode) {
        return null; // Will redirect via useEffect
    }

    if (error) {
        return (
            <div className="flex justify-center items-center min-h-screen bg-white px-4">
                <div className="text-center p-8 bg-red-50 rounded-lg shadow-md max-w-lg">
                    <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
                    <h1 className="text-2xl font-bold text-red-600 mb-2">An Error Occurred</h1>
                    <p className="text-gray-600">{error}</p>
                </div>
            </div>
        );
    }

    return (
        <main className="bg-gray-50 min-h-screen">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-16">
                
                {/* --- Header --- */}
                <div className="text-center mb-12">
                    <h1 className="text-4xl font-extrabold text-gray-900 sm:text-5xl tracking-tight">
                        Meet Our Medical Team
                    </h1>
                    <p className="mt-4 max-w-2xl mx-auto text-xl text-gray-600">
                        Expert specialists dedicated to your well-being.
                    </p>
                    <div className="mt-6 mx-auto w-24 h-1.5 bg-green-500 rounded"></div>
                </div>

                {/* --- Search and Filter Section --- */}
                <div className="flex flex-col md:flex-row gap-4 mb-10 p-6 bg-white rounded-xl shadow-sm border max-w-4xl mx-auto">
                    <div className="relative flex-1">
                        <label htmlFor="search-doctor" className="sr-only">Search by name or qualification</label>
                        <Search className="absolute inset-y-0 left-0 pl-4 h-full w-5 text-gray-400 pointer-events-none" />
                        <input
                            id="search-doctor"
                            type="text"
                            placeholder="Search by name or qualification..."
                            className="pl-12 pr-4 py-3 w-full border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 text-lg"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <div className="w-full md:w-72">
                        <label htmlFor="filter-specialization" className="sr-only">Filter by specialization</label>
                        <select
                            id="filter-specialization"
                            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 text-lg"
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
                
                {/* --- Doctors Grid --- */}
                {filteredDoctors.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                        {filteredDoctors.map((doctor) => (
                            <DoctorCard key={doctor._id} doctor={doctor} />
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-16">
                        <h3 className="text-2xl font-semibold text-gray-700">No Doctors Found</h3>
                        <p className="text-gray-500 mt-2">No doctors found matching your criteria. Please try a different search or filter.</p>
                    </div>
                )}

            </div>
        </main>
    );
}
