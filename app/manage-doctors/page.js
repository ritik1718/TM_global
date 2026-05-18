'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { User, ClipboardList, UserPlus, Stethoscope, Edit, Pencil, Trash2, Search } from "lucide-react";
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import Sidebar from '@/components/AdminSidebar';
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import Loader from '@/components/Loader';
import { cacheInvalidate, CACHE_KEYS } from '@/app/lib/apiCache';

const ManageDoctors = () => {
    const { data: session, status } = useSession();
    const { hospCode, isLoading: hospCodeLoading } = useHospCode();
    const router = useRouter();

    const [doctors, setDoctors] = useState([]);
    const [isDataLoading, setIsDataLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedSpeciality, setSelectedSpeciality] = useState('All');
    const [specialities, setSpecialities] = useState(['All']);

    // Authorization check
    useEffect(() => {
        if (status === 'loading') return;
        if (!session || session.user?.role !== 'admin') {
            router.push('/');
        }
    }, [session, status, router]);

    // Hospital selection check
    useEffect(() => {
        if (status === 'loading' || hospCodeLoading) return;
        if (!hospCode && status === 'authenticated') {
            router.push('/hospitals');
        }
    }, [hospCode, hospCodeLoading, status, router]);

    // Fetch doctors when hospCode is available
    useEffect(() => {
        if (status === 'authenticated' && session?.user?.role === 'admin' && hospCode) {
            fetchDoctors();
        }
    }, [session, status, hospCode]);

    const fetchDoctors = async () => {
        setIsDataLoading(true);
        try {
            const res = await fetch(`/api/get-doctors/${hospCode}`, { method: "GET" });
            const data = await res.json();
            if (Array.isArray(data)) {
                setDoctors(data);
                const allSpecialities = ['All', ...new Set(data.map(doc => doc.specialization))];
                setSpecialities(allSpecialities);
            } else {
                setDoctors([]);
            }
        } catch (error) {
            console.error('Error fetching doctors:', error);
            toast.error('Failed to fetch doctors.');
        } finally {
            setIsDataLoading(false);
        }
    };

    /**
     * Extracts the public_id from a Cloudinary URL.
     */
    const getPublicIdFromUrl = (url) => {
        if (!url) return null;
        try {
            const regex = /upload\/(?:v\d+\/)?([^\.]+)/;
            const match = url.match(regex);
            return match ? match[1] : null;
        } catch (error) {
            console.error("Error extracting public_id from URL:", error);
            return null;
        }
    };

    /**
     * Calls the backend API to delete an asset from Cloudinary.
     */
    const deleteFromCloudinary = async (publicId) => {
        if (!publicId) return;
        try {
            await fetch('/api/cloudinary-delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ public_id: publicId }),
            });
        } catch (error) {
            console.error("Error calling Cloudinary delete API:", error);
            toast.error("Could not delete an associated image.");
        }
    };

    const handleDelete = async (doctorToDelete) => {
        if (window.confirm(`Are you sure you want to delete Dr. ${doctorToDelete.name}?`)) {
            try {
                // Step 1: Delete images from Cloudinary first
                const profilePicPublicId = getPublicIdFromUrl(doctorToDelete.profilePicture);
                const signaturePublicId = getPublicIdFromUrl(doctorToDelete.signature);

                await Promise.all([
                    deleteFromCloudinary(profilePicPublicId),
                    deleteFromCloudinary(signaturePublicId)
                ]);

                // Step 2: Delete the doctor record from the database
                const res = await fetch(`/api/get-single-dr/${hospCode}/${doctorToDelete.email}`, {
                    method: 'DELETE',
                });

                if (!res.ok) {
                    const errorData = await res.json();
                    throw new Error(errorData.message || 'Database deletion failed');
                }

                toast.success('Doctor deleted successfully!');
                // ✅ Invalidate shared doctors cache so Register, all-doctors,
                // Services & doctor-list all get fresh data on next visit.
                cacheInvalidate(CACHE_KEYS.doctors(hospCode));
                await fetchDoctors();

            } catch (error) {
                console.error('Failed to delete doctor:', error);
                toast.error(`Failed to delete doctor: ${error.message}`);
            }
        }
    };

    const filteredDoctors = doctors.filter(doctor =>
        (doctor.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
         doctor.email.toLowerCase().includes(searchTerm.toLowerCase())) &&
        (selectedSpeciality === 'All' || doctor.specialization === selectedSpeciality)
    );

    // Show loader while checking session or hospital
    if (status === 'loading' || hospCodeLoading) {
        return <Loader variant="fullpage" message="Loading..." submessage="Preparing doctor management securely." />;
    }

    // No hospital selected
    if (!hospCode) {
        return null; // Will redirect via useEffect
    }

    // After loading, if the user is a confirmed admin, render the page
    if (status === 'authenticated' && session.user?.role === 'admin') {
        return (
            <div className="flex flex-col md:flex-row min-h-screen bg-gray-50">
                <Sidebar userRole={'admin'} activePage="Manage Doctors"/>
                <main className="flex-1 bg-white md:bg-gray-50 md:p-6 overflow-x-hidden">
                    <div className="max-w-6xl mx-auto md:bg-white md:rounded-[2rem] md:shadow-sm md:border md:border-gray-100 p-5 md:p-8 mt-4 md:mt-0">
                        <div className="mb-6 md:mb-8 border-b border-gray-100 pb-4">
                            <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 tracking-tight">Manage Doctors</h1>
                            <p className="text-sm text-gray-500 mt-1">View, search, edit or remove doctors from your hospital network.</p>
                        </div>

                        <div className="flex flex-col md:flex-row gap-4 mb-8">
                                {/* Search Input */}
                                <div className="relative flex-1">
                                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                        <Search size={20} className="text-gray-400" />
                                    </div>
                                    <input
                                        type="text"
                                        placeholder="Search by name or email..."
                                        className="pl-11 w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#019863] focus:bg-white focus:border-[#019863] transition-all placeholder-gray-400"
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                    />
                                </div>
                                {/* Speciality Filter */}
                                <div className="w-full md:w-64">
                                    <select
                                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#019863] focus:bg-white focus:border-[#019863] transition-all appearance-none cursor-pointer"
                                        value={selectedSpeciality}
                                        onChange={(e) => setSelectedSpeciality(e.target.value)}
                                        style={{ backgroundImage: "url(\"data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e\")", backgroundPosition: "right 0.5rem center", backgroundRepeat: "no-repeat", backgroundSize: "1.5em 1.5em", paddingRight: "2.5rem" }}
                                    >
                                        {specialities.map(speciality => (
                                            <option key={speciality} value={speciality}>{speciality}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            
                            {/* Conditional display for the doctor list */}
                            {isDataLoading ? (
                                <Loader variant="inline" message="Loading doctors..." />
                            ) : filteredDoctors.length === 0 ? (
                                <div className="text-center py-10 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                                    <p className="text-gray-500 font-medium">No doctors found.</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                                    {filteredDoctors.map((doctor) => (
                                        <div key={doctor._id} className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow p-5 flex flex-col relative group">
                                            <div className="absolute top-4 right-4">
                                                <span className="px-2.5 py-1 text-[10px] uppercase tracking-wider font-bold rounded-full bg-emerald-50 text-[#019863] border border-emerald-100">
                                                    {doctor.specialization}
                                                </span>
                                            </div>
                                            
                                            <div className="flex items-center mb-4 mt-2">
                                                <div className="relative h-14 w-14 rounded-full border-2 border-emerald-50 overflow-hidden bg-gray-100 shadow-sm flex-shrink-0">
                                                    <Link href={`/dr-patients/${doctor.email}`}>
                                                        <Image 
                                                            src={doctor.profilePicture || 'https://placehold.co/40x40/E0E0E0/6C6C6C?text=Dr'} 
                                                            alt={doctor.name} 
                                                            fill
                                                            className="object-cover" 
                                                        />
                                                    </Link>
                                                </div>
                                                <div className="ml-4 pr-8">
                                                    <Link href={`/dr-patients/${doctor.email}`}>
                                                        <h3 className="text-base font-bold text-gray-900 hover:text-[#019863] transition-colors line-clamp-1">{doctor.name}</h3>
                                                    </Link>
                                                    <p className="text-xs font-medium text-gray-500 line-clamp-1">{doctor.email}</p>
                                                </div>
                                            </div>

                                            <div className="space-y-2 mb-6 flex-1">
                                                <div className="flex items-center text-sm text-gray-600">
                                                    <span className="font-semibold w-20 text-gray-400 text-xs uppercase tracking-wider">Exp.</span>
                                                    <span className="font-medium">{doctor.experience} yrs</span>
                                                </div>
                                                <div className="flex items-center text-sm text-gray-600">
                                                    <span className="font-semibold w-20 text-gray-400 text-xs uppercase tracking-wider">Phone</span>
                                                    <span className="font-medium">{doctor.phone}</span>
                                                </div>
                                                <div className="flex items-center text-sm text-gray-600">
                                                    <span className="font-semibold w-20 text-gray-400 text-xs uppercase tracking-wider">Days</span>
                                                    <span className="font-medium line-clamp-1">{doctor.availability?.days?.join(', ') || 'N/A'}</span>
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between pt-4 border-t border-gray-50 mt-auto">
                                                <Link href={`/edit-dr-profiles/${doctor.email}`} className="flex items-center justify-center gap-2 flex-1 py-2 text-sm font-semibold text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-xl transition-colors mr-2">
                                                    <Pencil size={16} /> Edit
                                                </Link>
                                                <button onClick={() => handleDelete(doctor)} className="flex items-center justify-center gap-2 flex-1 py-2 text-sm font-semibold text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 rounded-xl transition-colors ml-2">
                                                    <Trash2 size={16} /> Delete
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                    </div>
                </main>
            </div>
        );
    }
    
    // Render nothing while redirecting or for any other state
    return null;
};

export default ManageDoctors;
