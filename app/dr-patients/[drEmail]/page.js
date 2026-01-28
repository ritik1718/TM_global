'use client';
import { useState, useEffect } from 'react';
import axios from 'axios';
import { Search, Phone, Mail, User, Calendar, Home, Loader2, AlertCircle } from 'lucide-react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useHospCode } from '@/app/lib/hooks/useHospCode';

// --- Patient Card Component ---
const PatientCard = ({ patient }) => {
    // Function to calculate age from Date of Birth
    const calculateAge = (dob) => {
        if (!dob) return 'N/A';
        const birthDate = new Date(dob);
        const today = new Date();
        let age = today.getFullYear() - birthDate.getFullYear();
        const m = today.getMonth() - birthDate.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
            age--;
        }
        return age;
    };

    return (
        <div className="bg-white rounded-xl shadow-md overflow-hidden transform hover:-translate-y-1 transition-transform duration-300 ease-in-out group border border-gray-200 h-full flex flex-col">
            <div className="p-5 flex items-center space-x-4 bg-gray-50/70">
                <div className="relative h-16 w-16 rounded-full overflow-hidden border-2 border-green-500 flex-shrink-0">
                    <img 
                        src={patient.profilePicture || `https://placehold.co/96x96/EBF5F3/1C160C?text=${patient.name ? patient.name.charAt(0) : 'P'}`} 
                        alt={`Photo of ${patient.name}`}
                        className="absolute inset-0 w-full h-full object-cover"
                    />
                </div>
                <div>
                    <h3 className="text-lg font-bold text-gray-800">{patient.name}</h3>
                    <p className="text-sm text-gray-500 capitalize">{patient.gender}</p>
                </div>
            </div>
            <div className="p-5 flex-grow space-y-3">
                <div className="flex items-center text-gray-700">
                    <Mail className="h-4 w-4 text-gray-400 mr-3 flex-shrink-0" />
                    <span className="truncate text-sm">{patient.email}</span>
                </div>
                <div className="flex items-center text-gray-700">
                    <Phone className="h-4 w-4 text-gray-400 mr-3 flex-shrink-0" />
                    <span className="text-sm">{patient.phone}</span>
                </div>
                <div className="flex items-center text-gray-700">
                    <Calendar className="h-4 w-4 text-gray-400 mr-3 flex-shrink-0" />
                    <span className="text-sm">{calculateAge(patient.dob)} years old</span>
                </div>
                <div className="flex items-start text-gray-700">
                    <Home className="h-4 w-4 text-gray-400 mr-3 mt-0.5 flex-shrink-0" />
                    <span className="text-sm">{patient.localaddress}, {patient.city}</span>
                </div>
            </div>
            <div className="p-4 bg-gray-50 border-t">
                 <button className="w-full text-sm py-2 px-4 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 transition-colors duration-300">
                    View Full Profile
                </button>
            </div>
        </div>
    );  
};

// --- Main Page Component ---
export default function DoctorPatientsPage() {
    const { hospCode, isLoading: hospCodeLoading } = useHospCode();
    const { data: session, status } = useSession();
    const router = useRouter();
    
    const [patients, setPatients] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [doctorEmail, setDoctorEmail] = useState('');

    // Check hospital selection
    useEffect(() => {
        if (status === 'loading' || hospCodeLoading) return;
        if (!hospCode && status === 'authenticated') {
            router.push('/hospitals');
        }
    }, [hospCode, hospCodeLoading, status, router]);

    useEffect(() => {
        // This effect reads the email directly from the window's URL path.
        // This is a framework-agnostic approach that avoids Next.js specific hooks.
        try {
            const pathSegments = window.location.pathname.split('/');
            // The email is expected to be the last part of the URL, e.g., /dr-patients/doctor@example.com
            const emailFromPath = pathSegments[pathSegments.length - 1];

            if (emailFromPath) {
                setDoctorEmail(decodeURIComponent(emailFromPath));
            } else {
                setError("Doctor's email could not be found in the URL.");
                setLoading(false);
            }
        } catch (e) {
             console.error("Error parsing URL:", e);
             setError("Could not read doctor's email from the URL.");
             setLoading(false);
        }
    }, []); // The empty dependency array ensures this runs only once on mount.

    useEffect(() => {
        // This effect runs only after we have a valid doctorEmail and hospCode
        const fetchPatients = async () => {
            if (!doctorEmail || !hospCode) return; // Don't fetch if the email or hospCode is missing

            try {
                setLoading(true);
                
                // Construct the API URL with the required query parameters
                const apiUrl = `/api/get-patients?HospCode=${hospCode}&doctorEmail=${doctorEmail}`;
                
                const response = await axios.get(apiUrl);

                if (response.data && Array.isArray(response.data.data)) {
                    setPatients(response.data.data);
                } else {
                    setPatients([]);
                }
                setError(null);

            } catch (err) {
                console.error("Failed to fetch patient data:", err);
                // Handle 404 (no patients found) gracefully without showing a big error screen
                if (err.response?.status === 404) {
                    setPatients([]);
                    setError(null); 
                } else {
                    setError(`We couldn't load the patient list. Please try again later.`);
                }
            } finally {
                setLoading(false);
            }
        };

        fetchPatients();
    }, [doctorEmail, hospCode]); // Dependency array ensures this runs when doctorEmail or hospCode is set

    // Filter patients based on the search term
    const filteredPatients = patients.filter(patient => {
        const nameMatch = patient.name && patient.name.toLowerCase().includes(searchTerm.toLowerCase());
        // FIX: Convert patient.phone to a string before calling .includes() to prevent runtime errors.
        const phoneMatch = patient.phone && String(patient.phone).includes(searchTerm);
        return nameMatch || phoneMatch;
    });
    
    // --- Render Logic ---

    if (loading || hospCodeLoading) {
        return (
            <div className="flex flex-col justify-center items-center min-h-screen bg-gray-50">
                <Loader2 className="h-16 w-16 text-green-600 animate-spin mb-4" />
                <p className="text-xl text-gray-700">Loading Patient Dashboard...</p>
            </div>
        );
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

    // Authorization check
    if (status === 'unauthenticated') {
        router.push('/');
        return null;
    }

    if (status === 'authenticated' && session.user?.role !== 'admin') {
        router.push('/');
        return null;
    }

    // No hospital selected
    if (!hospCode) {
        return null; // Will redirect via useEffect
    }

    return (
        <main className="bg-gray-50 min-h-screen">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-16">
                
                <div className="text-center mb-10">
                    <h1 className="text-4xl font-extrabold text-gray-800 sm:text-5xl tracking-tight">
                        ALL Patients related to this doctor
                    </h1>
                    <p className="mt-4 max-w-2xl mx-auto text-lg text-gray-600">
                        A complete list of approved patients for <span className="font-semibold text-green-700">{doctorEmail}</span>.
                    </p>
                </div>

                <div className="relative mb-8 max-w-lg mx-auto">
                    <label htmlFor="search-patient" className="sr-only">Search by name or phone</label>
                    <Search className="absolute inset-y-0 left-0 pl-4 h-full w-5 text-gray-400 pointer-events-none" />
                    <input
                        id="search-patient"
                        type="text"
                        placeholder="Search by name or phone..."
                        className="pl-12 pr-4 py-3 w-full border border-gray-300 rounded-full focus:ring-2 focus:ring-green-500 focus:border-green-500 text-base"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                
                {filteredPatients.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredPatients.map((patient) => (
                            <PatientCard key={patient._id} patient={patient} />
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-16 px-6 bg-white rounded-lg shadow-sm border">
                        <User className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                        <h3 className="text-2xl font-semibold text-gray-700">No Patients Found</h3>
                        <p className="text-gray-500 mt-2 max-w-md mx-auto">
                            {searchTerm 
                                ? "No patients match your search criteria." 
                                : "No approved patients were found for this doctor."
                            }
                        </p>
                    </div>
                )}

            </div>
        </main>
    );
}
