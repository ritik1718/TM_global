// Hospital Search Page - Inspired by Mayo Clinic & Cleveland Clinic designs
'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Link from 'next/link';

export default function HospitalSearch() {
    const { data: session, status: sessionStatus, update } = useSession();
    const router = useRouter();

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

    const handleSelectHospital = async (hospital) => {
        if (sessionStatus === 'loading') {
            toast.info('Please wait, checking session...');
            return;
        }

        try {
            setSelectingHospitalId(hospital._id || hospital.HospCode);
            toast.info(`Selecting ${hospital.Hospitalname}...`);
            localStorage.setItem('selectedHospCode', hospital.HospCode);
            localStorage.setItem('selectedHospitalName', hospital.Hospitalname);

            if (session?.user) {
                const response = await fetch('/api/auth/set-hospital', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ hospCode: hospital.HospCode }),
                });
                const result = await response.json();

                if (response.ok && result.success) {
                    await update({ hospCode: hospital.HospCode });
                    toast.success(`Hospital selected!`);
                    router.push('/');
                    router.refresh();
                } else {
                    toast.error(result.error || 'Failed');
                    setSelectingHospitalId(null);
                }
            } else {
                toast.success(`Hospital selected!`);
                router.push('/Register');
                router.refresh();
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
    const HospitalCard = ({ hospital, showDistance = false }) => (
        <div className="group bg-white rounded-lg border border-gray-100 hover:border-green-200 hover:shadow-lg transition-all duration-300 overflow-hidden">
            <div className="p-5">
                <div className="flex gap-4">
                    {/* Logo */}
                    <div className="flex-shrink-0">
                        {hospital.logo?.url ? (
                            <img
                                src={hospital.logo.url}
                                alt={hospital.Hospitalname}
                                className="w-16 h-16 rounded-lg object-cover border border-gray-100"
                            />
                        ) : (
                            <div className="w-16 h-16 rounded-lg bg-gradient-to-br from-green-50 to-amber-50 flex items-center justify-center border border-green-100">
                                <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                                </svg>
                            </div>
                        )}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                            <h3 className="font-semibold text-gray-900 group-hover:text-green-700 transition-colors line-clamp-1 text-lg">
                                {hospital.Hospitalname}
                            </h3>
                            {showDistance && hospital.distance && (
                                <span className="flex-shrink-0 bg-amber-50 text-amber-700 px-2.5 py-1 rounded-full text-xs font-medium border border-amber-100">
                                    {hospital.distance.toFixed(1)} km
                                </span>
                            )}
                        </div>

                        <div className="flex items-center gap-2 mt-1.5 mb-2">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${hospital.HospType === 'Government'
                                ? 'bg-blue-50 text-blue-700 border border-blue-100'
                                : hospital.HospType === 'Private'
                                    ? 'bg-purple-50 text-purple-700 border border-purple-100'
                                    : 'bg-orange-50 text-orange-700 border border-orange-100'
                                }`}>
                                {hospital.HospType}
                            </span>
                            {hospital.HospCode && (
                                <span className="text-xs text-gray-400 font-mono">
                                    #{hospital.HospCode}
                                </span>
                            )}
                        </div>

                        <p className="text-sm text-gray-500 line-clamp-1 mb-3">
                            {hospital.localaddress}, {hospital.city}, {hospital.state} - {hospital.pinCode}
                        </p>

                        {/* Action Row */}
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => handleSelectHospital(hospital)}
                                disabled={selectingHospitalId === (hospital._id || hospital.HospCode) || sessionStatus === 'loading'}
                                className="inline-flex items-center justify-center min-w-[90px] gap-1.5 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-70"
                            >
                                {selectingHospitalId === (hospital._id || hospital.HospCode) ? (
                                    <>
                                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                        Selecting...
                                    </>
                                ) : (
                                    <>
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                        </svg>
                                        Select
                                    </>
                                )}
                            </button>

                            {hospital.location?.coordinates && (
                                <a
                                    href={`https://www.google.com/maps/dir/?api=1&destination=${hospital.location.coordinates[1]},${hospital.location.coordinates[0]}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 bg-white border border-gray-200 hover:border-green-300 hover:bg-green-50 text-gray-700 px-3 py-2 rounded-lg text-sm font-medium transition-colors"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                    </svg>
                                    Directions
                                </a>
                            )}

                            {hospital.phone && (
                                <a
                                    href={`tel:${hospital.phone}`}
                                    className="inline-flex items-center gap-1.5 bg-white border border-gray-200 hover:border-green-300 hover:bg-green-50 text-gray-700 px-3 py-2 rounded-lg text-sm font-medium transition-colors"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                                    </svg>
                                    Call
                                </a>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen" style={{ backgroundColor: '#FAFDF7' }}>
            <ToastContainer position="top-center" autoClose={2500} />

            {/* Hero Search Section - Clean, Minimalist */}
            <div className="bg-white border-b border-gray-100">
                <div className="max-w-6xl mx-auto px-4 py-8">
                    {/* Stats Row */}
                    {stats && (
                        <div className="flex flex-wrap items-center justify-center gap-6 mb-8">
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-green-500"></div>
                                <span className="text-sm text-gray-600">
                                    <strong className="text-gray-900">{stats.overview?.total || 0}</strong> Hospitals
                                </span>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                                <span className="text-sm text-gray-600">
                                    <strong className="text-gray-900">{stats.overview?.government || 0}</strong> Government
                                </span>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-purple-500"></div>
                                <span className="text-sm text-gray-600">
                                    <strong className="text-gray-900">{stats.overview?.private || 0}</strong> Private
                                </span>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-orange-500"></div>
                                <span className="text-sm text-gray-600">
                                    <strong className="text-gray-900">{stats.overview?.trust || 0}</strong> Trust
                                </span>
                            </div>
                        </div>
                    )}

                    {/* Main Search Bar - Large, Centered */}
                    <div className="max-w-3xl mx-auto mb-6">
                        <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                            </div>
                            <input
                                ref={searchInputRef}
                                type="text"
                                value={searchFilters.searchTerm}
                                onChange={handleSearchInputChange}
                                onKeyDown={handleKeyDown}
                                onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                                className="w-full pl-12 pr-32 py-4 bg-white border border-gray-200 rounded-xl text-lg placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500 shadow-sm"
                                placeholder="Search hospitals by name..."
                                autoComplete="off"
                            />
                            <button
                                onClick={searchByName}
                                className="absolute right-2 top-1/2 -translate-y-1/2 bg-green-600 hover:bg-green-700 text-white px-6 py-2.5 rounded-lg font-medium transition-colors"
                            >
                                Search
                            </button>

                            {/* Autocomplete Dropdown */}
                            {showSuggestions && suggestions.length > 0 && (
                                <div
                                    ref={suggestionsRef}
                                    className="absolute z-50 w-full mt-2 bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden"
                                >
                                    <div className="max-h-80 overflow-y-auto">
                                        {suggestions.map((hospital, index) => (
                                            <div
                                                key={hospital._id}
                                                onClick={() => handleSuggestionClick(hospital)}
                                                className={`px-4 py-3 cursor-pointer border-b border-gray-50 last:border-b-0 ${index === selectedIndex ? 'bg-green-50' : 'hover:bg-gray-50'
                                                    }`}
                                            >
                                                <p className="font-medium text-gray-900">{hospital.Hospitalname}</p>
                                                <p className="text-sm text-gray-500">{hospital.city}, {hospital.state}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Secondary Search Options */}
                    <div className="max-w-3xl mx-auto">
                        <div className="flex flex-wrap items-center justify-center gap-3">
                            <span className="text-sm text-gray-500">Or search by:</span>

                            <div className="flex items-center gap-2">
                                <input
                                    type="text"
                                    value={searchFilters.pincode}
                                    onChange={(e) => setSearchFilters(prev => ({ ...prev, pincode: e.target.value }))}
                                    className="w-32 px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500"
                                    placeholder="Pincode"
                                    onKeyPress={(e) => e.key === 'Enter' && searchByPincode()}
                                />
                                <button
                                    onClick={searchByPincode}
                                    className="p-2 bg-white border border-gray-200 rounded-lg hover:bg-green-50 hover:border-green-200 transition-colors"
                                >
                                    <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                                    </svg>
                                </button>
                            </div>

                            <div className="flex items-center gap-2">
                                <input
                                    type="text"
                                    value={searchFilters.city}
                                    onChange={(e) => setSearchFilters(prev => ({ ...prev, city: e.target.value }))}
                                    className="w-32 px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500"
                                    placeholder="City"
                                    onKeyPress={(e) => e.key === 'Enter' && searchByCity()}
                                />
                                <button
                                    onClick={searchByCity}
                                    className="p-2 bg-white border border-gray-200 rounded-lg hover:bg-green-50 hover:border-green-200 transition-colors"
                                >
                                    <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                                    </svg>
                                </button>
                            </div>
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
                    <div className="flex flex-col items-center justify-center py-20">
                        <div className="w-12 h-12 border-4 border-green-100 border-t-green-600 rounded-full animate-spin mb-4"></div>
                        <p className="text-gray-500">Loading hospitals...</p>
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
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                                <svg className="w-5 h-5 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                                </svg>
                                Hospitals Near You
                            </h2>
                         <h2 className="flex items-center gap-2">
    <a 
        href="https://www.register.time-matters.app/editHospital"
        target="_blank"
        rel="noopener noreferrer"
        className="group relative bg-gradient-to-r from-emerald-400/20 via-green-400/20 to-emerald-400/20 backdrop-blur-sm border border-emerald-300/50 hover:border-emerald-400/80 text-emerald-800 px-5 py-2.5 rounded-lg font-semibold text-sm shadow-lg hover:shadow-emerald-200/50 hover:-translate-y-0.5 transition-all duration-300 flex items-center gap-2 bg-white/70"
    >
        <svg className="w-4 h-4 text-emerald-600" fill="currentColor" viewBox="0 0 20 20">
            <path d="M10.394 2.08a1 1 0 00-.788 0l-7 3a1 1 0 000 1.84L5.25 8.051a.999.999 0 01.356-.257l4-1.714a1 1 0 11.788 1.838L7.667 9.088l1.94.831a1 1 0 00.787 0l7-3a1 1 0 000-1.838l-7-3zM3.31 9.397L5 10.12v4.102a8.969 8.969 0 00-1.05-.174 1 1 0 01-.89-.89 11.115 11.115 0 01.25-3.762zM9.3 16.573A9.026 9.026 0 007 14.935v-3.957l1.818.78a3 3 0 002.364 0l5.508-2.361a11.026 11.026 0 01.25 3.762 1 1 0 01-.89.89 8.968 8.968 0 00-5.35 2.524 1 1 0 01-1.4 0zM6 18a1 1 0 001-1v-2.065a8.935 8.935 0 00-2-.712V17a1 1 0 001 1z"/>
        </svg>
        Open Your Own Hospital
    </a>
</h2>

                            {locationStatus === 'granted' && (
                                <span className="text-xs bg-green-50 text-green-700 px-2.5 py-1 rounded-full border border-green-100">
                                    📍 Location enabled
                                </span>
                            )}
                        </div>

                        {locationStatus === 'pending' && (
                            <div className="bg-amber-50 border border-amber-100 rounded-lg p-6 text-center">
                                <div className="w-10 h-10 border-4 border-amber-200 border-t-amber-500 rounded-full animate-spin mx-auto mb-3"></div>
                                <p className="text-amber-800 font-medium">Requesting location access...</p>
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
                                                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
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
                            <div className="flex items-center justify-center py-8">
                                <div className="w-8 h-8 border-4 border-green-100 border-t-green-600 rounded-full animate-spin mr-3"></div>
                                <span className="text-gray-500">Finding nearby hospitals...</span>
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
                        <h3 className="text-lg font-semibold text-gray-900 mb-1">No Hospitals Found</h3>
                        <p className="text-gray-500">Try adjusting your search criteria</p>
                    </div>
                )}
            </main>

            {/* Mobile Register Button */}
            <div className="sm:hidden fixed bottom-4 left-4 right-4 z-40">
                <Link
                    href="https://www.register.time-matters.app"
                    className="flex items-center justify-center gap-2 w-full bg-amber-500 hover:bg-amber-600 text-white py-3 rounded-xl font-medium shadow-lg transition-colors"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    Register Your Hospital
                </Link>
            </div>
        </div>
    );
}
