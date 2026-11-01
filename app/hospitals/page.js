// Hospital Search Page - Inspired by Mayo Clinic & Cleveland Clinic designs
'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Link from 'next/link';
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import Loader from '@/components/Loader';

// // ─── Selection Gate and Redirection States & Helpers ───────────────────────────

export default function HospitalSearch() {
    const { data: session, status: sessionStatus } = useSession();
    const router = useRouter();
    const { hospCode, updateHospCode } = useHospCode();

    const [showGate, setShowGate] = useState(true);
    const [pendingRedirectRole, setPendingRedirectRole] = useState(null);

    const [nearbyHospitals, setNearbyHospitals] = useState([]);
    const [allHospitals, setAllHospitals] = useState([]);
    const [searchResults, setSearchResults] = useState([]);
    const [loading, setLoading] = useState(true);
    const [nearbyLoading, setNearbyLoading] = useState(false);
    const [selectingHospitalId, setSelectingHospitalId] = useState(null);
    const [stats, setStats] = useState(null);
    const [activeSearchType, setActiveSearchType] = useState(null);
    const [locationStatus, setLocationStatus] = useState('pending');

    // Autocomplete states
    const [suggestions, setSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [loadingSuggestions, setLoadingSuggestions] = useState(false);
    const [selectedIndex, setSelectedIndex] = useState(-1);

    const searchInputRef = useRef(null);
    const suggestionsRef = useRef(null);
    const debounceTimer = useRef(null);

    const [searchFilters, setSearchFilters] = useState({
        searchTerm: '',
        pincode: '',
        city: '',
        radius: 10
    });
    const [searchCategory, setSearchCategory] = useState('name');

    const [userLocation, setUserLocation] = useState(null);

    useEffect(() => {
        fetchStats();
        initializeData();
    }, []);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (
                suggestionsRef.current &&
                !suggestionsRef.current.contains(event.target) &&
                searchInputRef.current &&
                !searchInputRef.current.contains(event.target)
            ) {
                setShowSuggestions(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const initializeData = () => {
        setLoading(true);
        fetchAllHospitals().finally(() => setLoading(false));

        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                async (position) => {
                    const location = {
                        latitude: position.coords.latitude,
                        longitude: position.coords.longitude
                    };
                    setUserLocation(location);
                    setLocationStatus('granted');
                    await fetchNearbyHospitals(location);
                },
                () => {
                    setLocationStatus('denied');
                }
            );
        } else {
            setLocationStatus('denied');
        }
    };

    const fetchStats = async () => {
        try {
            const response = await fetch('/api/hospitals/stats');
            const result = await response.json();
            if (result.success) {
                setStats(result.data);
            }
        } catch (error) {
            console.error('Error fetching stats:', error);
        }
    };

    const fetchAllHospitals = async () => {
        try {
            const response = await fetch('/api/hospitals/all?limit=50');
            const result = await response.json();
            if (result.success) {
                setAllHospitals(result.data);
            }
        } catch (error) {
            console.error('Error fetching all hospitals:', error);
        }
    };

    const fetchNearbyHospitals = async (location) => {
        setNearbyLoading(true);
        try {
            const response = await fetch(
                `/api/hospitals/nearby?latitude=${location.latitude}&longitude=${location.longitude}&radius=${searchFilters.radius}&limit=20`
            );
            const result = await response.json();
            if (result.success) {
                setNearbyHospitals(result.data);
            }
        } catch (error) {
            console.error('Error fetching nearby hospitals:', error);
        } finally {
            setNearbyLoading(false);
        }
    };

    const executeRedirect = (roleType, currentHospCode) => {
        const targetHospCode = currentHospCode || hospCode;
        if (!targetHospCode) {
            toast.info("Please select a hospital below first. Once selected, you will be redirected automatically.");
            setShowGate(false);
            setPendingRedirectRole(roleType);
            return;
        }

        const userRole = session?.user?.role;

        if (roleType === 'patient') {
            if (sessionStatus === 'authenticated') {
                router.push('/');
            } else {
                router.push('/Register');
            }
            return;
        }

        if (roleType === 'staff') {
            if (sessionStatus !== 'authenticated') {
                router.push('/Register'); // guest role redirects to Register
                return;
            }

            if (userRole === 'admin' || userRole === 'doctor') {
                router.push('/owner');
            } else if (userRole === 'technician') {
                router.push(`/technician/${targetHospCode}`);
            } else if (userRole === 'receptionist') {
                router.push(`/receptionist/${targetHospCode}`);
            } else if (userRole === 'pharmacist') {
                router.push(`/pharmacist/${targetHospCode}`);
            } else {
                router.push('/');
            }
        }
    };

    const handleSelectHospital = async (hospital) => {
        if (sessionStatus === 'loading') {
            toast.info('Please wait, checking session...');
            return;
        }

        try {
            const code = hospital.HospCode;
            setSelectingHospitalId(hospital._id || code);
            toast.info(`Selecting ${hospital.Hospitalname}...`);

            if (session?.user) {
                const response = await fetch('/api/auth/set-hospital', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ hospCode: code }),
                });
                const result = await response.json();

                if (response.ok && result.success) {
                    // ✅ Update hook state + localStorage + JWT in one call → Navbar re-renders instantly
                    await updateHospCode(code, hospital.Hospitalname, hospital);
                    toast.success(`Hospital selected!`);

                    if (pendingRedirectRole) {
                        executeRedirect(pendingRedirectRole, code);
                    } else {
                        router.push('/');
                    }
                } else {
                    toast.error(result.error || 'Failed');
                    setSelectingHospitalId(null);
                }
            } else {
                // Guest: still update hook so Navbar reacts
                await updateHospCode(code, hospital.Hospitalname, hospital);
                toast.success(`Hospital selected!`);

                if (pendingRedirectRole) {
                    executeRedirect(pendingRedirectRole, code);
                } else {
                    router.push('/');
                }
            }
        } catch (error) {
            console.error('Error:', error);
            toast.error('Failed to select hospital');
            setSelectingHospitalId(null);
        }
    };

    const fetchSuggestions = useCallback(async (query) => {
        if (!query || query.length < 2) {
            setSuggestions([]);
            setShowSuggestions(false);
            return;
        }
        setLoadingSuggestions(true);
        try {
            const response = await fetch(`/api/hospitals/search?q=${encodeURIComponent(query)}&limit=8`);
            const result = await response.json();
            if (result.success) {
                setSuggestions(result.data);
                setShowSuggestions(true);
            }
        } catch (error) {
            console.error('Error fetching suggestions:', error);
        } finally {
            setLoadingSuggestions(false);
        }
    }, []);

    const handleSearchInputChange = (e) => {
        const value = e.target.value;
        setSearchFilters(prev => ({ ...prev, searchTerm: value }));
        setSelectedIndex(-1);
        if (debounceTimer.current) clearTimeout(debounceTimer.current);
        debounceTimer.current = setTimeout(() => fetchSuggestions(value), 300);
    };

    const handleSuggestionClick = (hospital) => {
        setSearchFilters(prev => ({ ...prev, searchTerm: hospital.Hospitalname }));
        setShowSuggestions(false);
        setSuggestions([]);
        setSearchResults([hospital]);
        setActiveSearchType('search');
        toast.success(`Found: ${hospital.Hospitalname}`);
    };

    const handleKeyDown = (e) => {
        if (!showSuggestions || suggestions.length === 0) return;
        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                setSelectedIndex(prev => prev < suggestions.length - 1 ? prev + 1 : prev);
                break;
            case 'ArrowUp':
                e.preventDefault();
                setSelectedIndex(prev => prev > 0 ? prev - 1 : -1);
                break;
            case 'Enter':
                e.preventDefault();
                if (selectedIndex >= 0 && selectedIndex < suggestions.length) {
                    handleSuggestionClick(suggestions[selectedIndex]);
                } else {
                    searchByName();
                }
                break;
            case 'Escape':
                setShowSuggestions(false);
                break;
        }
    };

    const retryLocation = () => {
        if (!navigator.geolocation) {
            toast.error("Geolocation is not supported");
            return;
        }
        setNearbyLoading(true);
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const location = {
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude
                };
                setUserLocation(location);
                setLocationStatus('granted');
                toast.success("Location captured!");
                await fetchNearbyHospitals(location);
            },
            (error) => {
                toast.error("Location access denied");
                setNearbyLoading(false);
            }
        );
    };

    const searchByName = async () => {
        if (!searchFilters.searchTerm || searchFilters.searchTerm.length < 2) {
            toast.error("Please enter at least 2 characters");
            return;
        }
        setLoading(true);
        setShowSuggestions(false);
        try {
            const response = await fetch(`/api/hospitals/search?q=${encodeURIComponent(searchFilters.searchTerm)}&limit=20`);
            const result = await response.json();
            if (result.success) {
                setSearchResults(result.data);
                setActiveSearchType('search');
                toast.success(`Found ${result.count} hospitals`);
            }
        } catch (error) {
            toast.error('Failed to search hospitals');
        } finally {
            setLoading(false);
        }
    };

    const searchByPincode = async () => {
        if (!searchFilters.pincode) {
            toast.error("Please enter a pincode");
            return;
        }
        setLoading(true);
        try {
            const response = await fetch(`/api/hospitals/pincode/${searchFilters.pincode}?limit=20`);
            const result = await response.json();
            if (result.success) {
                setSearchResults(result.data);
                setActiveSearchType('pincode');
                toast.success(`Found ${result.count} hospitals`);
            }
        } catch (error) {
            toast.error('Failed to search hospitals');
        } finally {
            setLoading(false);
        }
    };

    const searchByCity = async () => {
        if (!searchFilters.city) {
            toast.error("Please enter a city name");
            return;
        }
        setLoading(true);
        try {
            const response = await fetch(`/api/hospitals/city/${encodeURIComponent(searchFilters.city)}?limit=20`);
            const result = await response.json();
            if (result.success) {
                setSearchResults(result.data);
                setActiveSearchType('city');
                toast.success(`Found ${result.count} hospitals`);
            }
        } catch (error) {
            toast.error('Failed to search hospitals');
        } finally {
            setLoading(false);
        }
    };

    const clearSearch = () => {
        setSearchResults([]);
        setActiveSearchType(null);
        setSearchFilters({ searchTerm: '', pincode: '', city: '', radius: 10 });
    };

    // Hospital Card Component - Clean Mayo Clinic inspired design
    const HospitalCard = ({ hospital, showDistance = false }) => {
        const [isExpanded, setIsExpanded] = useState(false);
        const estDate = hospital.dateOfEstablishment ? new Date(hospital.dateOfEstablishment).getFullYear() : 'N/A';

        return (
            <div className="group bg-white rounded-2xl border border-gray-200 hover:border-emerald-300 hover:shadow-xl hover:shadow-emerald-900/5 transition-all duration-300 overflow-visible relative flex flex-col h-full">

                {/* ---- Top Core Info (Always Visible) ---- */}
                <div className="p-4 sm:p-5 bg-white relative z-20 rounded-2xl">
                    <div className="flex gap-3 sm:gap-4 mb-3">
                        {/* Logo */}
                        <div className="flex-shrink-0">
                            {hospital.logo?.url ? (
                                <img src={hospital.logo.url} alt={hospital.Hospitalname} className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl object-cover border border-gray-100 shadow-sm" />
                            ) : (
                                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-emerald-50 flex items-center justify-center border border-emerald-100 shadow-sm">
                                    <span className="text-xl sm:text-2xl">🏥</span>
                                </div>
                            )}
                        </div>

                        {/* Basic Info */}
                        <div className="flex-1 min-w-0">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1.5">
                                <h3 className="font-bold text-gray-900 group-hover:text-emerald-700 transition-colors line-clamp-1 text-base sm:text-lg">
                                    {hospital.Hospitalname}
                                </h3>
                                {showDistance && hospital.distance && (
                                    <span className="self-start sm:self-auto inline-flex flex-shrink-0 bg-blue-50 text-blue-700 px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wider uppercase border border-blue-100">
                                        {hospital.distance.toFixed(1)} km
                                    </span>
                                )}
                            </div>

                            <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                                <span className={`inline-flex items-center px-2 py-0.5 rounded text-[9px] sm:text-[10px] uppercase font-bold tracking-wider ${hospital.HospType === 'Government' ? 'bg-blue-50 text-blue-700' : hospital.HospType === 'Private' ? 'bg-purple-50 text-purple-700' : 'bg-orange-50 text-orange-700'}`}>
                                    {hospital.HospType}
                                </span>
                                {hospital.HospCode && (
                                    <span className="text-[9px] sm:text-[10px] text-gray-400 font-mono bg-gray-50 px-1.5 py-0.5 rounded border border-gray-100">
                                        #{hospital.HospCode}
                                    </span>
                                )}
                            </div>

                            <p className="text-[13px] text-gray-500 line-clamp-1 flex items-center gap-1.5 leading-tight">
                                <svg className="w-3.5 h-3.5 shrink-0 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                                {hospital.city}, {hospital.state}
                            </p>
                        </div>
                    </div>

                    {/* Primary Action Button (Always Visible) */}
                    <div className="flex items-center justify-between mt-3 sm:mt-4">
                        <button
                            onClick={() => handleSelectHospital(hospital)}
                            disabled={selectingHospitalId === (hospital._id || hospital.HospCode) || sessionStatus === 'loading'}
                            className="inline-flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-1.5 rounded-lg text-xs font-bold shadow-sm transition-all active:scale-[0.98] disabled:opacity-70 disabled:active:scale-100"
                        >
                            {selectingHospitalId === (hospital._id || hospital.HospCode) ? (
                                <>
                                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    Connecting...
                                </>
                            ) : (
                                'Select Hospital'
                            )}
                        </button>

                        {/* Mobile toggle & Desktop hover hint */}
                        <button
                            onClick={() => setIsExpanded(!isExpanded)}
                            className="lg:hidden ml-3 inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-gray-500 hover:bg-gray-50 rounded-xl border border-gray-200 transition-colors shrink-0"
                        >
                            {isExpanded ? 'Less' : 'More'} Info
                            <svg className={`w-4 h-4 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" /></svg>
                        </button>

                        <span className="hidden lg:flex items-center text-xs font-semibold text-emerald-600/70 group-hover:opacity-0 transition-opacity whitespace-nowrap px-2">
                            Hover for info <svg className="w-3.5 h-3.5 ml-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" /></svg>
                        </span>
                    </div>
                </div>

                {/* ---- Expanded / Hover Details ---- */}
                <div className={`
                ${isExpanded ? 'max-h-[500px] opacity-100 border-t border-gray-100' : 'max-h-0 opacity-0'} 
                lg:absolute lg:top-[90%] lg:left-0 lg:w-full lg:z-30 lg:shadow-xl lg:rounded-b-2xl lg:border-t-0 lg:-mt-[1px]
                lg:group-hover:top-full lg:group-hover:px-0 lg:group-hover:max-h-[500px] lg:group-hover:opacity-100 lg:group-hover:border-t lg:group-hover:border-gray-200
                transition-all duration-300 ease-in-out bg-gray-50/95 backdrop-blur-sm overflow-hidden
            `}>
                    <div className="p-4 sm:p-5 pt-3">
                        {/* Extra Details Grid */}
                        <div className="grid grid-cols-2 gap-y-3 gap-x-4 mb-4 text-sm">
                            <div className="col-span-2 text-gray-600 text-[11px] sm:text-xs">
                                <span className="font-semibold text-gray-900 block mb-0.5">Location</span>
                                {hospital.localaddress}, {hospital.city}, {hospital.state} - {hospital.pinCode}
                            </div>

                            {(hospital.email || hospital.phone) && (
                                <div className="col-span-2 sm:col-span-1">
                                    <span className="text-[10px] uppercase font-bold text-gray-400 block mb-0.5">Contact</span>
                                    {hospital.phone && <div className="text-gray-700 font-medium text-xs flex items-center gap-1.5"><svg className="w-3.5 h-3.5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>{hospital.phone}</div>}
                                    {hospital.email && <div className="text-gray-500 text-xs truncate lg:max-w-[150px]" title={hospital.email}>{hospital.email}</div>}
                                </div>
                            )}

                            <div className="col-span-2 sm:col-span-1">
                                <span className="text-[10px] uppercase font-bold text-gray-400 block mb-0.5">Establish Year</span>
                                <div className="text-gray-700 font-medium text-xs">{estDate}</div>
                            </div>

                            {hospital.landingPage?.headline && (
                                <div className="col-span-2 bg-emerald-100/50 rounded-lg p-3 mt-1 border border-emerald-100">
                                    <p className="text-xs font-medium text-emerald-800 italic">"{hospital.landingPage.headline}"</p>
                                </div>
                            )}
                        </div>

                        {/* Secondary Action Buttons */}
                        <div className="flex items-center gap-2">
                            {hospital.location?.coordinates && (
                                <a href={`https://www.google.com/maps/dir/?api=1&destination=${hospital.location.coordinates[1]},${hospital.location.coordinates[0]}`}
                                    target="_blank" rel="noopener noreferrer"
                                    className="flex-1 inline-flex items-center justify-center gap-1.5 bg-white border border-gray-300 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 text-gray-700 rounded-xl px-3 py-2 text-xs font-bold transition-all shadow-sm">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                                    Map
                                </a>
                            )}

                            {hospital.phone && (
                                <a href={`tel:${hospital.phone}`}
                                    className="flex-1 inline-flex items-center justify-center gap-1.5 bg-white border border-gray-300 hover:border-green-400 hover:bg-green-50 hover:text-green-700 text-gray-700 rounded-xl px-3 py-2 text-xs font-bold transition-all shadow-sm">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
                                    Call
                                </a>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        );
    };
    return (
        <div className="min-h-screen" style={{ backgroundColor: '#FAFDF7' }}>
            <ToastContainer position="top-center" autoClose={2500} />

            {/* Selection Gate Overlay */}
            {showGate && (
                <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col items-center justify-center p-6 transition-all duration-300">
                    {/* Cross Button */}
                    <button
                        onClick={() => setShowGate(false)}
                        className="absolute top-6 right-6 text-slate-400 hover:text-white p-2.5 bg-slate-900/50 hover:bg-slate-900 rounded-full transition-all border border-slate-800"
                        title="Close"
                    >
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>

                    <div className="max-w-xl w-full text-center flex flex-col items-center">
                        <h1 className="text-3xl sm:text-4xl font-bold text-white mb-10 tracking-tight">
                            Who's using the platform?
                        </h1>

                        {/* Profiles Row */}
                        <div className="flex flex-row flex-wrap justify-center gap-6 sm:gap-10 mb-12">
                            {/* Patient Profile */}
                            <button
                                onClick={() => executeRedirect('patient')}
                                className="group flex flex-col items-center focus:outline-none"
                            >
                                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-gradient-to-tr from-emerald-500 to-teal-600 border-4 border-slate-800 group-hover:border-emerald-400 group-hover:scale-105 transition-all flex items-center justify-center shadow-lg shadow-emerald-500/10">
                                    <span className="text-4xl sm:text-5xl group-hover:animate-bounce">🩺</span>
                                </div>
                                <span className="mt-4 text-sm sm:text-base font-semibold text-slate-300 group-hover:text-white transition-colors">
                                    Patient
                                </span>
                            </button>

                            {/* Staff Profile */}
                            <button
                                onClick={() => executeRedirect('staff')}
                                className="group flex flex-col items-center focus:outline-none"
                            >
                                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-gradient-to-tr from-blue-500 to-indigo-600 border-4 border-slate-800 group-hover:border-blue-400 group-hover:scale-105 transition-all flex items-center justify-center shadow-lg shadow-blue-500/10">
                                    <span className="text-4xl sm:text-5xl group-hover:animate-bounce">🏥</span>
                                </div>
                                <span className="mt-4 text-sm sm:text-base font-semibold text-slate-300 group-hover:text-white transition-colors">
                                    Hospital Staff
                                </span>
                            </button>

                            {/* Explore Page Profile */}
                            <button
                                onClick={() => setShowGate(false)}
                                className="group flex flex-col items-center focus:outline-none"
                            >
                                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-gradient-to-tr from-purple-500 to-pink-600 border-4 border-slate-800 group-hover:border-purple-400 group-hover:scale-105 transition-all flex items-center justify-center shadow-lg shadow-purple-500/10">
                                    <span className="text-4xl sm:text-5xl group-hover:animate-bounce">🔍</span>
                                </div>
                                <span className="mt-4 text-sm sm:text-base font-semibold text-slate-300 group-hover:text-white transition-colors">
                                    Choose Hospital
                                </span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Hero Search Section - Compacted */}
            <div className="bg-white border-b border-gray-100">
                <div className="max-w-5xl mx-auto px-4 py-4">
                    {/* Stats Row */}
                    {stats && (
                        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 sm:gap-4 mb-4">
                            <div className="flex items-center gap-1.5 sm:gap-2">
                                <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-emerald-600 shrink-0"></div>
                                <span className="text-[11px] sm:text-sm text-gray-600 whitespace-nowrap">
                                    <strong className="text-gray-900">{stats.overview?.total || 0}</strong> Hospitals
                                </span>
                            </div>
                            <div className="flex items-center gap-1.5 sm:gap-2">
                                <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-teal-500 shrink-0"></div>
                                <span className="text-[11px] sm:text-sm text-gray-600 whitespace-nowrap">
                                    <strong className="text-gray-900">{stats.overview?.government || 0}</strong> Government
                                </span>
                            </div>
                            <div className="flex items-center gap-1.5 sm:gap-2">
                                <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-emerald-400 shrink-0"></div>
                                <span className="text-[11px] sm:text-sm text-gray-600 whitespace-nowrap">
                                    <strong className="text-gray-900">{stats.overview?.private || 0}</strong> Private
                                </span>
                            </div>
                            <div className="flex items-center gap-1.5 sm:gap-2">
                                <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-green-500 shrink-0"></div>
                                <span className="text-[11px] sm:text-sm text-gray-600 whitespace-nowrap">
                                    <strong className="text-gray-900">{stats.overview?.trust || 0}</strong> Trust
                                </span>
                            </div>
                        </div>
                    )}

                    {/* Warning Notice Banner when hospCode is missing but mode is selected */}
                    {pendingRedirectRole && !hospCode && (
                        <div className="max-w-3xl mx-auto mb-6 px-4">
                            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center gap-3 shadow-sm">
                                <span className="text-2xl">⚠️</span>
                                <div className="flex-1">
                                    <h4 className="font-bold text-amber-900 text-sm">Action Required: Select Hospital first</h4>
                                    <p className="text-xs text-amber-700 mt-0.5">
                                        You selected <strong>{pendingRedirectRole === 'staff' ? 'Hospital Staff' : 'Patient'}</strong> mode. Please select a hospital from the list below. Once chosen, you will be redirected automatically to your designated view.
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Compound Search Bar - YouTube Style */}
                    <div className="max-w-3xl mx-auto mb-6">
                        <div className="flex shadow-sm rounded-full border border-gray-300 overflow-visible bg-white focus-within:border-emerald-500 focus-within:ring-1 focus-within:ring-emerald-500 transition-all z-20 relative">
                            {/* Category Dropdown */}
                            <div className="relative border-r border-gray-300 bg-gray-50 flex items-center rounded-l-full w-[85px] sm:w-auto shrink-0 transition-all">
                                <select
                                    value={searchCategory}
                                    onChange={(e) => {
                                        setSearchCategory(e.target.value);
                                        setSearchFilters({ searchTerm: '', pincode: '', city: '', radius: 10 });
                                    }}
                                    className="pl-3 pr-6 sm:pl-4 sm:pr-8 py-2.5 sm:py-3 w-full text-xs sm:text-sm text-gray-700 focus:outline-none appearance-none hover:bg-gray-100 bg-transparent h-full font-medium cursor-pointer rounded-l-full"
                                >
                                    <option value="name">Name</option>
                                    <option value="pincode">Pincode</option>
                                    <option value="city">City</option>
                                </select>
                                <div className="absolute right-2 sm:right-3 pointer-events-none text-gray-500">
                                    <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                                </div>
                            </div>

                            {/* Input Area */}
                            <div className="relative flex-1 bg-white flex items-center min-w-0">
                                {searchCategory === 'name' && (
                                    <input
                                        ref={searchInputRef}
                                        type="text"
                                        value={searchFilters.searchTerm}
                                        onChange={handleSearchInputChange}
                                        onKeyDown={handleKeyDown}
                                        onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                                        className="w-full pl-3 pr-2 sm:pl-4 sm:pr-4 py-2.5 sm:py-3 text-[13px] sm:text-base placeholder-gray-400 focus:outline-none bg-transparent truncate"
                                        placeholder="Search hospitals..."
                                        autoComplete="off"
                                    />
                                )}
                                {searchCategory === 'pincode' && (
                                    <input
                                        type="text"
                                        value={searchFilters.pincode}
                                        onChange={(e) => setSearchFilters(prev => ({ ...prev, pincode: e.target.value }))}
                                        onKeyPress={(e) => e.key === 'Enter' && searchByPincode()}
                                        className="w-full pl-3 pr-2 sm:pl-4 sm:pr-4 py-2.5 sm:py-3 text-[13px] sm:text-base placeholder-gray-400 focus:outline-none bg-transparent truncate"
                                        placeholder="Enter pincode..."
                                    />
                                )}
                                {searchCategory === 'city' && (
                                    <input
                                        type="text"
                                        value={searchFilters.city}
                                        onChange={(e) => setSearchFilters(prev => ({ ...prev, city: e.target.value }))}
                                        onKeyPress={(e) => e.key === 'Enter' && searchByCity()}
                                        className="w-full pl-3 pr-2 sm:pl-4 sm:pr-4 py-2.5 sm:py-3 text-[13px] sm:text-base placeholder-gray-400 focus:outline-none bg-transparent truncate"
                                        placeholder="Enter city..."
                                    />
                                )}

                                {/* Autocomplete Dropdown */}
                                {searchCategory === 'name' && showSuggestions && suggestions.length > 0 && (
                                    <div
                                        ref={suggestionsRef}
                                        className="absolute z-50 w-full mt-3 left-0 bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden"
                                    >
                                        <div className="max-h-80 overflow-y-auto">
                                            {suggestions.map((hospital, index) => (
                                                <div
                                                    key={hospital._id}
                                                    onClick={() => handleSuggestionClick(hospital)}
                                                    className={`px-4 py-3 cursor-pointer border-b border-gray-50 last:border-b-0 ${index === selectedIndex ? 'bg-emerald-50' : 'hover:bg-gray-50'}`}
                                                >
                                                    <p className="font-medium text-gray-900">{hospital.Hospitalname}</p>
                                                    <p className="text-sm text-gray-500">{hospital.city}, {hospital.state}</p>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Search Button */}
                            <button
                                onClick={() => {
                                    if (searchCategory === 'name') searchByName();
                                    else if (searchCategory === 'pincode') searchByPincode();
                                    else if (searchCategory === 'city') searchByCity();
                                    setShowSuggestions(false);
                                }}
                                className="bg-gray-50 hover:bg-gray-100 border-l border-gray-300 w-12 sm:w-16 sm:px-0 py-2.5 sm:py-3 transition-colors flex items-center justify-center text-gray-600 rounded-r-full shrink-0"
                            >
                                <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                            </button>
                        </div>
                    </div>

                    {/* Active Search Banner */}
                    {activeSearchType && searchResults.length > 0 && (
                        <div className="max-w-3xl mx-auto mt-4">
                            <div className="flex items-center justify-between bg-green-50 border border-green-100 rounded-lg px-4 py-2.5">
                                <span className="text-sm text-green-800">
                                    Found <strong>{searchResults.length}</strong> hospitals matching your search
                                </span>
                                <button
                                    onClick={clearSearch}
                                    className="text-sm text-green-700 hover:text-green-800 font-medium flex items-center gap-1"
                                >
                                    Clear
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Main Content */}
            <main className="max-w-6xl mx-auto px-4 pb-12">
                {/* Loading State */}
                {loading && allHospitals.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-20 w-full">
                        <Loader variant="section" message="Loading medical centers..." submessage="" />
                    </div>
                )}

                {/* Search Results */}
                {activeSearchType && searchResults.length > 0 && (
                    <section className="mb-10">
                        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                            <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            Search Results
                        </h2>
                        <div className="grid gap-4 lg:grid-cols-2">
                            {searchResults.map((hospital) => (
                                <HospitalCard key={hospital._id} hospital={hospital} />
                            ))}
                        </div>
                    </section>
                )}

                {/* Nearby Hospitals Section */}
                {!activeSearchType && (
                    <section className="mb-10">
                        <div className="flex flex-row items-center justify-between mb-4 border-b border-gray-100 pb-2 gap-2">
                            <h2 className="text-base sm:text-lg font-semibold text-gray-900 flex items-start sm:items-center gap-1.5 sm:gap-2">
                                <svg className="w-4 h-4 sm:w-5 sm:h-5 text-green-600 mt-1 sm:mt-0 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                                </svg>
                                <span className="leading-tight">Hospitals Near You</span>
                            </h2>

                            {locationStatus === 'granted' && (
                                <span className="text-[10px] sm:text-xs bg-green-50 text-green-700 px-2 py-1 sm:px-2.5 sm:py-1 rounded-full border border-green-100 whitespace-nowrap shrink-0">
                                    📍 Location enabled
                                </span>
                            )}
                        </div>

                        {locationStatus === 'pending' && (
                            <div className="bg-amber-50 border border-amber-100 rounded-lg p-6 flex flex-col items-center justify-center text-center">
                                <Loader variant="inline" message="" />
                                <p className="text-amber-800 font-medium mt-3">Requesting location access...</p>
                                <p className="text-sm text-amber-600 mt-1">This helps us find hospitals near you</p>
                            </div>
                        )}

                        {locationStatus === 'denied' && (
                            <div className="bg-white border border-gray-200 rounded-lg p-6">
                                <div className="flex flex-col sm:flex-row items-center gap-4">
                                    <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center">
                                        <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                        </svg>
                                    </div>
                                    <div className="text-center sm:text-left flex-1">
                                        <p className="font-medium text-gray-900">Enable location for better results</p>
                                        <p className="text-sm text-gray-500">We'll show hospitals closest to you first</p>
                                    </div>
                                    <button
                                        onClick={retryLocation}
                                        disabled={nearbyLoading}
                                        className="bg-green-600 hover:bg-green-700 text-white px-5 py-2.5 rounded-lg font-medium transition-colors disabled:opacity-50 flex items-center gap-2"
                                    >
                                        {nearbyLoading ? (
                                            <>
                                                <Loader variant="button" />
                                                Getting location...
                                            </>
                                        ) : (
                                            <>
                                                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                                    <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                                                </svg>
                                                Enable Location
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>
                        )}

                        {locationStatus === 'granted' && nearbyLoading && (
                            <div className="flex flex-col items-center justify-center py-8 w-full">
                                <Loader variant="inline" message="Finding nearby hospitals..." />
                            </div>
                        )}

                        {locationStatus === 'granted' && !nearbyLoading && nearbyHospitals.length === 0 && (
                            <div className="bg-amber-50 border border-amber-100 rounded-lg p-6 text-center">
                                <p className="text-amber-800 font-medium">No hospitals found within 10km</p>
                                <p className="text-sm text-amber-600 mt-1">Try searching by city or pincode instead</p>
                            </div>
                        )}

                        {locationStatus === 'granted' && nearbyHospitals.length > 0 && (
                            <div className="grid gap-4 lg:grid-cols-2">
                                {nearbyHospitals.map((hospital) => (
                                    <HospitalCard key={hospital._id} hospital={hospital} showDistance={true} />
                                ))}
                            </div>
                        )}
                    </section>
                )}

                {/* All Hospitals Section */}
                {!activeSearchType && allHospitals.length > 0 && (
                    <section>
                        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                            <svg className="w-5 h-5 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                                <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z" />
                            </svg>
                            All Hospitals
                            <span className="text-sm font-normal text-gray-400">({allHospitals.length})</span>
                        </h2>
                        <div className="grid gap-4 lg:grid-cols-2">
                            {allHospitals.map((hospital) => (
                                <HospitalCard key={hospital._id} hospital={hospital} />
                            ))}
                        </div>
                    </section>
                )}

                {/* Empty State */}
                {!loading && allHospitals.length === 0 && searchResults.length === 0 && (
                    <div className="text-center py-20">
                        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                            </svg>
                        </div>
                        <h3 className="text-base font-semibold text-gray-900 mb-1">No Hospitals Found</h3>
                        <p className="text-gray-500">Try adjusting your search criteria</p>
                    </div>
                )}

                {/* Subtle Register Link at Bottom */}
                <div className="mt-12 pt-8 border-t border-gray-200 text-center flex flex-col items-center justify-center">
                    <p className="text-gray-500 text-sm mb-2">Are you a healthcare provider?</p>
                    <a
                        href="https://register.time-matters.fit/Register"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-600 hover:text-emerald-700 font-medium text-sm flex items-center justify-center gap-1.5 hover:underline transition-all"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
                        Open Your Own Hospital
                    </a>
                </div>
            </main>
        </div>
    );
}