// components/HospitalSearch.jsx
'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useSession } from 'next-auth/react'; // ADDED
import { useRouter } from 'next/navigation'; // ADDED
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Link from 'next/link';

export default function HospitalSearch() {
    const { data: session, update } = useSession(); // ADDED
    const router = useRouter(); // ADDED
    
    const [hospitals, setHospitals] = useState([]);
    const [loading, setLoading] = useState(false);
    const [stats, setStats] = useState(null);
    const [activeTab, setActiveTab] = useState('nearby');
    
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
        useLocation: false,
        radius: 5
    });
    
    const [userLocation, setUserLocation] = useState(null);
    const [fetchingLocation, setFetchingLocation] = useState(false);

    // Fetch statistics on mount
    useEffect(() => {
        fetchStats();
    }, []);

    // Click outside to close suggestions
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (
                suggestionsRef.current &&
                !suggestionsRef.current.contains(event.target) &&
                !searchInputRef.current.contains(event.target)
            ) {
                setShowSuggestions(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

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

    // ADDED: Handle hospital selection and JWT update
// In HospitalSearch.jsx - handleSelectHospital function
const handleSelectHospital = async (hospital) => {
    try {
        toast.info(`Selecting ${hospital.Hospitalname}...`);
        
        // Store in localStorage
        localStorage.setItem('selectedHospCode', hospital.HospCode);
        localStorage.setItem('selectedHospitalName', hospital.Hospitalname);
        
        // If logged in, update JWT session
        if (session?.user) {
            const response = await fetch('/api/auth/set-hospital', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ hospCode: hospital.HospCode }),
            });
            
            const result = await response.json();
            
            if (response.ok && result.success) {
                // ✅ THIS TRIGGERS JWT CALLBACK WITH trigger:"update"
                await update({ hospCode: hospital.HospCode });
                toast.success(`Hospital selected!`);
                
                // ✅ Wait for session to update, then redirect
                setTimeout(() => {
                    window.location.href = '/'; // Full page reload ensures fresh session
                }, 1500);
            } else {
                toast.error(result.error || 'Failed');
            }
        } else {
            toast.success(`Hospital selected!`);
            setTimeout(() => router.push('/'), 1000);
        }
        
    } catch (error) {
        console.error('Error:', error);
        toast.error('Failed to select hospital');
    }
};


    // Debounced autocomplete fetch
    const fetchSuggestions = useCallback(async (query) => {
        if (!query || query.length < 2) {
            setSuggestions([]);
            setShowSuggestions(false);
            return;
        }

        setLoadingSuggestions(true);
        try {
            const response = await fetch(
                `/api/hospitals/search?q=${encodeURIComponent(query)}&limit=8`
            );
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

    // Handle search input change with debounce
    const handleSearchInputChange = (e) => {
        const value = e.target.value;
        setSearchFilters(prev => ({ ...prev, searchTerm: value }));
        setSelectedIndex(-1);

        // Clear previous timer
        if (debounceTimer.current) {
            clearTimeout(debounceTimer.current);
        }

        // Set new timer for debounced search
        debounceTimer.current = setTimeout(() => {
            fetchSuggestions(value);
        }, 300);
    };

    // Handle suggestion click
    const handleSuggestionClick = (hospital) => {
        setSearchFilters(prev => ({ ...prev, searchTerm: hospital.Hospitalname }));
        setShowSuggestions(false);
        setSuggestions([]);
        
        // Automatically search for this hospital
        setHospitals([hospital]);
        toast.success(`Selected: ${hospital.Hospitalname}`);
    };

    // Handle keyboard navigation
    const handleKeyDown = (e) => {
        if (!showSuggestions || suggestions.length === 0) return;

        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                setSelectedIndex(prev => 
                    prev < suggestions.length - 1 ? prev + 1 : prev
                );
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
                    handleSearch();
                }
                break;
            case 'Escape':
                setShowSuggestions(false);
                break;
        }
    };

    const getUserLocation = () => {
        if (!navigator.geolocation) {
            toast.error("Geolocation is not supported by your browser");
            return;
        }

        setFetchingLocation(true);
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const location = {
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude
                };
                setUserLocation(location);
                setFetchingLocation(false);
                toast.success("Location captured successfully!");
                setSearchFilters(prev => ({ ...prev, useLocation: true }));
            },
            (error) => {
                let errorMessage = "Unable to retrieve location";
                switch(error.code) {
                    case error.PERMISSION_DENIED:
                        errorMessage = "Location access denied";
                        break;
                    case error.POSITION_UNAVAILABLE:
                        errorMessage = "Location information unavailable";
                        break;
                    case error.TIMEOUT:
                        errorMessage = "Location request timed out";
                        break;
                }
                toast.error(errorMessage);
                setFetchingLocation(false);
            }
        );
    };

    const searchNearby = async () => {
        if (!userLocation) {
            toast.error("Please enable location first");
            return;
        }

        setLoading(true);
        try {
            const response = await fetch(
                `/api/hospitals/nearby?latitude=${userLocation.latitude}&longitude=${userLocation.longitude}&radius=${searchFilters.radius}&limit=20`
            );
            const result = await response.json();
            
            if (result.success) {
                setHospitals(result.data);
                toast.success(`Found ${result.count} nearby hospitals`);
            } else {
                toast.error(result.message || 'Search failed');
            }
        } catch (error) {
            console.error('Error:', error);
            toast.error('Failed to search hospitals');
        } finally {
            setLoading(false);
        }
    };

    const searchByName = async () => {
        if (!searchFilters.searchTerm || searchFilters.searchTerm.length < 2) {
            toast.error("Please enter at least 2 characters");
            return;
        }

        setLoading(true);
        setShowSuggestions(false);
        try {
            const response = await fetch(
                `/api/hospitals/search?q=${encodeURIComponent(searchFilters.searchTerm)}&limit=20`
            );
            const result = await response.json();
            
            if (result.success) {
                setHospitals(result.data);
                toast.success(`Found ${result.count} hospitals`);
            } else {
                toast.error(result.message || 'Search failed');
            }
        } catch (error) {
            console.error('Error:', error);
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
            const response = await fetch(
                `/api/hospitals/pincode/${searchFilters.pincode}?limit=20`
            );
            const result = await response.json();
            
            if (result.success) {
                setHospitals(result.data);
                toast.success(`Found ${result.count} hospitals in ${searchFilters.pincode}`);
            } else {
                toast.error(result.message || 'Search failed');
            }
        } catch (error) {
            console.error('Error:', error);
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
            const response = await fetch(
                `/api/hospitals/city/${encodeURIComponent(searchFilters.city)}?limit=20`
            );
            const result = await response.json();
            
            if (result.success) {
                setHospitals(result.data);
                toast.success(`Found ${result.count} hospitals in ${searchFilters.city}`);
            } else {
                toast.error(result.message || 'Search failed');
            }
        } catch (error) {
            console.error('Error:', error);
            toast.error('Failed to search hospitals');
        } finally {
            setLoading(false);
        }
    };

    const getAllHospitals = async () => {
        setLoading(true);
        try {
            const response = await fetch('/api/hospitals/all?limit=50');
            const result = await response.json();
            
            if (result.success) {
                setHospitals(result.data);
                toast.success(`Found ${result.count} hospitals`);
            } else {
                toast.error(result.message || 'Search failed');
            }
        } catch (error) {
            console.error('Error:', error);
            toast.error('Failed to fetch hospitals');
        } finally {
            setLoading(false);
        }
    };

    const handleSearch = () => {
        switch (activeTab) {
            case 'nearby':
                searchNearby();
                break;
            case 'search':
                searchByName();
                break;
            case 'pincode':
                searchByPincode();
                break;
            case 'city':
                searchByCity();
                break;
            case 'all':
                getAllHospitals();
                break;
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-green-50 py-8 px-4">
            <ToastContainer position="top-right" autoClose={3000} />
            
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-emerald-500 to-green-600 rounded-2xl mb-4 shadow-lg">
                        <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                    </div>
                    <h1 className="text-4xl font-bold bg-gradient-to-r from-emerald-700 via-green-600 to-emerald-700 bg-clip-text text-transparent mb-2">
                        Find Hospitals
                    </h1>
                    <p className="text-gray-600">Search nearby hospitals or browse by location</p>
                </div>

                {/* Statistics Cards */}
                {stats && (
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
                        <div className="bg-white rounded-2xl shadow-lg p-6 border-2 border-emerald-100">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm text-gray-600 font-medium">Total Hospitals</p>
                                    <p className="text-3xl font-bold text-emerald-600">{stats.overview.total || 0}</p>
                                </div>
                                <div className="w-12 h-12 bg-emerald-100 rounded-xl flex items-center justify-center">
                                    <svg className="w-6 h-6 text-emerald-600" fill="currentColor" viewBox="0 0 20 20">
                                        <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z" />
                                    </svg>
                                </div>
                            </div>
                        </div>
                        
                        <div className="bg-white rounded-2xl shadow-lg p-6 border-2 border-blue-100">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm text-gray-600 font-medium">Government</p>
                                    <p className="text-3xl font-bold text-blue-600">{stats.overview.government || 0}</p>
                                </div>
                                <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                                    <svg className="w-6 h-6 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                                        <path d="M10 3.5a1.5 1.5 0 013 0V4a1 1 0 001 1h3a1 1 0 011 1v3a1 1 0 01-1 1h-.5a1.5 1.5 0 000 3h.5a1 1 0 011 1v3a1 1 0 01-1 1h-3a1 1 0 01-1-1v-.5a1.5 1.5 0 00-3 0v.5a1 1 0 01-1 1H6a1 1 0 01-1-1v-3a1 1 0 00-1-1h-.5a1.5 1.5 0 010-3H4a1 1 0 001-1V6a1 1 0 011-1h3a1 1 0 001-1v-.5z" />
                                    </svg>
                                </div>
                            </div>
                        </div>
                        
                        <div className="bg-white rounded-2xl shadow-lg p-6 border-2 border-purple-100">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm text-gray-600 font-medium">Private</p>
                                    <p className="text-3xl font-bold text-purple-600">{stats.overview.private || 0}</p>
                                </div>
                                <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center">
                                    <svg className="w-6 h-6 text-purple-600" fill="currentColor" viewBox="0 0 20 20">
                                        <path fillRule="evenodd" d="M4 4a2 2 0 012-2h8a2 2 0 012 2v12a1 1 0 110 2h-3a1 1 0 01-1-1v-2a1 1 0 00-1-1H9a1 1 0 00-1 1v2a1 1 0 01-1 1H4a1 1 0 110-2V4zm3 1h2v2H7V5zm2 4H7v2h2V9zm2-4h2v2h-2V5zm2 4h-2v2h2V9z" clipRule="evenodd" />
                                    </svg>
                                </div>
                            </div>
                        </div>
                        
                        <div className="bg-white rounded-2xl shadow-lg p-6 border-2 border-orange-100">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm text-gray-600 font-medium">Trust</p>
                                    <p className="text-3xl font-bold text-orange-600">{stats.overview.trust || 0}</p>
                                </div>
                                <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center">
                                    <svg className="w-6 h-6 text-orange-600" fill="currentColor" viewBox="0 0 20 20">
                                        <path fillRule="evenodd" d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" clipRule="evenodd" />
                                    </svg>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Search Panel */}
                <div className="bg-white rounded-3xl shadow-2xl border border-emerald-100 p-8 mb-8">
                    {/* Tabs */}
                    <div className="flex flex-wrap gap-2 mb-6 border-b border-gray-200 pb-4">
                        <button
                            onClick={() => setActiveTab('nearby')}
                            className={`px-6 py-3 rounded-xl font-semibold transition-all ${
                                activeTab === 'nearby'
                                    ? 'bg-gradient-to-r from-emerald-600 to-green-600 text-white shadow-lg'
                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                        >
                            📍 Nearby
                        </button>
                        <button
                            onClick={() => setActiveTab('search')}
                            className={`px-6 py-3 rounded-xl font-semibold transition-all ${
                                activeTab === 'search'
                                    ? 'bg-gradient-to-r from-emerald-600 to-green-600 text-white shadow-lg'
                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                        >
                            🔍 Search Name
                        </button>
                        <button
                            onClick={() => setActiveTab('pincode')}
                            className={`px-6 py-3 rounded-xl font-semibold transition-all ${
                                activeTab === 'pincode'
                                    ? 'bg-gradient-to-r from-emerald-600 to-green-600 text-white shadow-lg'
                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                        >
                            📮 Pincode
                        </button>
                        <button
                            onClick={() => setActiveTab('city')}
                            className={`px-6 py-3 rounded-xl font-semibold transition-all ${
                                activeTab === 'city'
                                    ? 'bg-gradient-to-r from-emerald-600 to-green-600 text-white shadow-lg'
                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                        >
                            🏙️ City
                        </button>
                        <button
                            onClick={() => setActiveTab('all')}
                            className={`px-6 py-3 rounded-xl font-semibold transition-all ${
                                activeTab === 'all'
                                    ? 'bg-gradient-to-r from-emerald-600 to-green-600 text-white shadow-lg'
                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                        >
                            📋 All
                        </button>

                      <Link href={"https://www.register.time-matters.app"}>    <button
                            
                            className={`px-6 py-3 rounded-xl font-semibold transition-all ${
                                activeTab === 'all'
                                    ? 'bg-gradient-to-r from-emerald-600 to-green-600 text-white shadow-lg'
                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                        >
                            Register Hospital
                        </button> </Link>
                    </div>

                    {/* Search Forms */}
                    <div className="space-y-4">
                        {/* Nearby Search */}
                        {activeTab === 'nearby' && (
                            <div className="space-y-4">
                                <div className="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-6">
                                    <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                                        <div className="flex-1">
                                            <h3 className="text-emerald-900 font-bold text-lg mb-2">GPS Location</h3>
                                            {userLocation ? (
                                                <div className="text-sm text-emerald-700">
                                                    <p>✓ Latitude: {userLocation.latitude.toFixed(6)}</p>
                                                    <p>✓ Longitude: {userLocation.longitude.toFixed(6)}</p>
                                                </div>
                                            ) : (
                                                <p className="text-emerald-700 text-sm">Click to capture your location</p>
                                            )}
                                        </div>
                                        <button
                                            onClick={getUserLocation}
                                            disabled={fetchingLocation}
                                            className="bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white px-6 py-3 rounded-xl font-semibold transition-all shadow-lg disabled:opacity-50 flex items-center gap-2"
                                        >
                                            {fetchingLocation ? (
                                                <>
                                                    <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                    </svg>
                                                    Fetching...
                                                </>
                                            ) : (
                                                <>
                                                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                                                        <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd"/>
                                                    </svg>
                                                    Capture Location
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </div>
                                
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                                        Search Radius (km)
                                    </label>
                                    <input
                                        type="number"
                                        value={searchFilters.radius}
                                        onChange={(e) => setSearchFilters(prev => ({ ...prev, radius: e.target.value }))}
                                        className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-4 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                                        placeholder="5"
                                        min="1"
                                        max="50"
                                    />
                                </div>
                            </div>
                        )}

                        {/* Name Search with Autocomplete */}
                        {activeTab === 'search' && (
                            <div className="relative">
                                <label className="block text-sm font-semibold text-gray-700 mb-2">
                                    Hospital Name
                                </label>
                                <div className="relative">
                                    <input
                                        ref={searchInputRef}
                                        type="text"
                                        value={searchFilters.searchTerm}
                                        onChange={handleSearchInputChange}
                                        onKeyDown={handleKeyDown}
                                        onFocus={() => {
                                            if (suggestions.length > 0) {
                                                setShowSuggestions(true);
                                            }
                                        }}
                                        className="w-full px-4 py-3 pr-10 border-2 border-gray-200 rounded-xl focus:ring-4 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                                        placeholder="Enter hospital name..."
                                        autoComplete="off"
                                    />
                                    {loadingSuggestions && (
                                        <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                            <svg className="animate-spin h-5 w-5 text-emerald-600" fill="none" viewBox="0 0 24 24">
                                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                            </svg>
                                        </div>
                                    )}
                                </div>
                                
                                {/* Autocomplete Dropdown */}
                                {showSuggestions && suggestions.length > 0 && (
                                    <div
                                        ref={suggestionsRef}
                                        className="absolute z-50 w-full mt-2 bg-white border-2 border-emerald-200 rounded-2xl shadow-2xl overflow-hidden"
                                    >
                                        <div className="max-h-96 overflow-y-auto">
                                            {suggestions.map((hospital, index) => (
                                                <div
                                                    key={hospital._id}
                                                    onClick={() => handleSuggestionClick(hospital)}
                                                    className={`px-4 py-3 cursor-pointer transition-colors border-b border-gray-100 last:border-b-0 ${
                                                        index === selectedIndex
                                                            ? 'bg-emerald-50'
                                                            : 'hover:bg-gray-50'
                                                    }`}
                                                >
                                                    <div className="flex items-start gap-3">
                                                        {hospital.logo?.url ? (
                                                            <img
                                                                src={hospital.logo.url}
                                                                alt={hospital.Hospitalname}
                                                                className="w-12 h-12 rounded-lg object-cover border-2 border-emerald-200"
                                                            />
                                                        ) : (
                                                            <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-emerald-100 to-green-100 flex items-center justify-center">
                                                                <svg className="w-6 h-6 text-emerald-600" fill="currentColor" viewBox="0 0 20 20">
                                                                    <path d="M10 3.5a1.5 1.5 0 013 0V4a1 1 0 001 1h3a1 1 0 011 1v3a1 1 0 01-1 1h-.5a1.5 1.5 0 000 3h.5a1 1 0 011 1v3a1 1 0 01-1 1h-3a1 1 0 01-1-1v-.5a1.5 1.5 0 00-3 0v.5a1 1 0 01-1 1H6a1 1 0 01-1-1v-3a1 1 0 00-1-1h-.5a1.5 1.5 0 010-3H4a1 1 0 001-1V6a1 1 0 011-1h3a1 1 0 001-1v-.5z" />
                                                                </svg>
                                                            </div>
                                                        )}
                                                        <div className="flex-1 min-w-0">
                                                            <p className="font-semibold text-gray-900 truncate">
                                                                {hospital.Hospitalname}
                                                            </p>
                                                            <p className="text-sm text-gray-600 truncate">
                                                                {hospital.city}, {hospital.state} - {hospital.pinCode}
                                                            </p>
                                                            <div className="flex items-center gap-2 mt-1">
                                                                <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                                                                    hospital.HospType === 'Government' ? 'bg-blue-100 text-blue-700' :
                                                                    hospital.HospType === 'Private' ? 'bg-purple-100 text-purple-700' :
                                                                    'bg-orange-100 text-orange-700'
                                                                }`}>
                                                                    {hospital.HospType}
                                                                </span>
                                                            </div>
                                                        </div>
                                                        <svg className="w-5 h-5 text-gray-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                                        </svg>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                        <div className="bg-gray-50 px-4 py-2 text-xs text-gray-600 flex items-center justify-between border-t border-gray-200">
                                            <span>Use ↑↓ to navigate, Enter to select</span>
                                            <span>{suggestions.length} result{suggestions.length !== 1 ? 's' : ''}</span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Pincode Search */}
                        {activeTab === 'pincode' && (
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">
                                    Pincode
                                </label>
                                <input
                                    type="text"
                                    value={searchFilters.pincode}
                                    onChange={(e) => setSearchFilters(prev => ({ ...prev, pincode: e.target.value }))}
                                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-4 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                                    placeholder="Enter pincode..."
                                    onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                                />
                            </div>
                        )}

                        {/* City Search */}
                        {activeTab === 'city' && (
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">
                                    City Name
                                </label>
                                <input
                                    type="text"
                                    value={searchFilters.city}
                                    onChange={(e) => setSearchFilters(prev => ({ ...prev, city: e.target.value }))}
                                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-4 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                                    placeholder="Enter city name..."
                                    onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                                />
                            </div>
                        )}

                        {/* All Hospitals */}
                        {activeTab === 'all' && (
                            <div className="bg-blue-50 border-2 border-blue-200 rounded-2xl p-6 text-center">
                                <p className="text-blue-900 font-semibold">
                                    Click search to view all registered hospitals
                                </p>
                            </div>
                        )}

                        {/* Search Button */}
                        <button
                            onClick={handleSearch}
                            disabled={loading || (activeTab === 'nearby' && !userLocation)}
                            className="w-full bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white px-8 py-4 rounded-xl font-bold text-lg transition-all shadow-lg hover:shadow-emerald-500/50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
                        >
                            {loading ? (
                                <>
                                    <svg className="animate-spin h-6 w-6" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                    </svg>
                                    Searching...
                                </>
                            ) : (
                                <>
                                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                    </svg>
                                    Search Hospitals
                                </>
                            )}
                        </button>
                    </div>
                </div>

                {/* Results */}
                <div>
                    {hospitals.length > 0 && (
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-2xl font-bold text-gray-900">
                                Found {hospitals.length} Hospital{hospitals.length !== 1 ? 's' : ''}
                            </h2>
                        </div>
                    )}

                    <div className="grid gap-6">
                        {hospitals.map((hospital) => (
                            <div
                                key={hospital._id}
                                className="bg-white rounded-2xl shadow-lg hover:shadow-2xl transition-all border-2 border-gray-100 hover:border-emerald-200 p-6"
                            >
                                <div className="flex flex-col md:flex-row gap-6">
                                    {/* Hospital Logo */}
                                    <div className="flex-shrink-0">
                                        {hospital.logo?.url ? (
                                            <div className="w-24 h-24 rounded-2xl overflow-hidden border-2 border-emerald-200">
                                                <img
                                                    src={hospital.logo.url}
                                                    alt={hospital.Hospitalname}
                                                    className="w-full h-full object-cover"
                                                />
                                            </div>
                                        ) : (
                                            <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-emerald-100 to-green-100 flex items-center justify-center">
                                                <svg className="w-12 h-12 text-emerald-600" fill="currentColor" viewBox="0 0 20 20">
                                                    <path d="M10 3.5a1.5 1.5 0 013 0V4a1 1 0 001 1h3a1 1 0 011 1v3a1 1 0 01-1 1h-.5a1.5 1.5 0 000 3h.5a1 1 0 011 1v3a1 1 0 01-1 1h-3a1 1 0 01-1-1v-.5a1.5 1.5 0 00-3 0v.5a1 1 0 01-1 1H6a1 1 0 01-1-1v-3a1 1 0 00-1-1h-.5a1.5 1.5 0 010-3H4a1 1 0 001-1V6a1 1 0 011-1h3a1 1 0 001-1v-.5z" />
                                                </svg>
                                            </div>
                                        )}
                                    </div>

                                    {/* Hospital Info */}
                                    <div className="flex-1">
                                        <div className="flex items-start justify-between mb-3">
                                            <div>
                                                <h3 className="text-2xl font-bold text-gray-900 mb-1">
                                                    {hospital.Hospitalname}
                                                </h3>
                                                <div className="flex flex-wrap gap-2">
                                                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                                                        hospital.HospType === 'Government' ? 'bg-blue-100 text-blue-700' :
                                                        hospital.HospType === 'Private' ? 'bg-purple-100 text-purple-700' :
                                                        'bg-orange-100 text-orange-700'
                                                    }`}>
                                                        {hospital.HospType}
                                                    </span>
                                                    {hospital.HospCode && (
                                                        <span className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-xs font-semibold">
                                                            {hospital.HospCode}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            
                                            {hospital.distance && (
                                                <div className="text-right">
                                                    <div className="bg-gradient-to-r from-emerald-500 to-green-500 text-white px-4 py-2 rounded-xl shadow-lg">
                                                        <p className="text-xs font-medium">Distance</p>
                                                        <p className="text-lg font-bold">{hospital.distance.toFixed(2)} km</p>
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm mb-4">
                                            <div className="flex items-start gap-2">
                                                <svg className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                                </svg>
                                                <p className="text-gray-700">
                                                    {hospital.localaddress}<br />
                                                    {hospital.city}, {hospital.state} - {hospital.pinCode}
                                                </p>
                                            </div>

                                            <div className="space-y-2">
                                                <div className="flex items-center gap-2">
                                                    <svg className="w-5 h-5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                                                    </svg>
                                                    <a href={`tel:${hospital.phone}`} className="text-emerald-600 hover:text-emerald-700 font-semibold">
                                                        {hospital.phone}
                                                    </a>
                                                </div>
                                                
                                                {hospital.email && (
                                                    <div className="flex items-center gap-2">
                                                        <svg className="w-5 h-5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                                        </svg>
                                                        <a href={`mailto:${hospital.email}`} className="text-emerald-600 hover:text-emerald-700">
                                                            {hospital.email}
                                                        </a>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Action Buttons - UPDATED SECTION */}
                                        <div className="flex flex-wrap gap-3">
                                            {/* NEW: Select Hospital Button */}
                                            <button
                                                onClick={() => handleSelectHospital(hospital)}
                                                className="bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white px-6 py-2 rounded-lg font-semibold transition-all flex items-center gap-2 text-sm shadow-lg hover:shadow-emerald-500/50"
                                            >
                                                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                                </svg>
                                                Select Hospital
                                            </button>
                                            
                                            {hospital.location?.coordinates && (
                                                <a
                                                    href={`https://www.google.com/maps/dir/?api=1&destination=${hospital.location.coordinates[1]},${hospital.location.coordinates[0]}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-semibold transition-all flex items-center gap-2 text-sm"
                                                >
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                                                    </svg>
                                                    Directions
                                                </a>
                                            )}
                                            
                                            <a
                                                href={`tel:${hospital.phone}`}
                                                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-semibold transition-all flex items-center gap-2 text-sm"
                                            >
                                                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                                    <path d="M2 3a1 1 0 011-1h2.153a1 1 0 01.986.836l.74 4.435a1 1 0 01-.54 1.06l-1.548.773a11.037 11.037 0 006.105 6.105l.774-1.548a1 1 0 011.059-.54l4.435.74a1 1 0 01.836.986V17a1 1 0 01-1 1h-2C7.82 18 2 12.18 2 5V3z" />
                                                </svg>
                                                Call
                                            </a>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* No Results */}
                    {!loading && hospitals.length === 0 && (
                        <div className="text-center py-16 bg-white rounded-3xl shadow-lg">
                            <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-6">
                                <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                            </div>
                            <h3 className="text-xl font-bold text-gray-900 mb-2">No Hospitals Found</h3>
                            <p className="text-gray-600">Try adjusting your search criteria</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
