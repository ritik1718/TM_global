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
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#019863] mx-auto mb-4"></div>
                    <p>Loading...</p>
                </div>
            </div>
        );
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
                <main className="flex-1 bg-white font-sans overflow-x-hidden">
                    <div className="max-w-6xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
                        <div className="bg-white rounded-xl shadow-sm p-4 md:p-6">
                            <h1 className="text-xl md:text-2xl font-bold mb-6">Manage Doctors</h1>
                            <div className="flex flex-col md:flex-row gap-4 mb-6">
                                {/* Search Input */}
                                <div className="relative flex-1">
                                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                        <Search size={18} className="text-gray-400" />
                                    </div>
                                    <input
                                        type="text"
                                        placeholder="Search doctors..."
                                        className="pl-10 w-full px-4 py-2 rounded-lg bg-gray-100 border-none"
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                    />
                                </div>
                                {/* Speciality Filter */}
                                <div className="w-full md:w-64">
                                    <select
                                        className="w-full px-4 py-2 rounded-lg bg-gray-100 border-none"
                                        value={selectedSpeciality}
                                        onChange={(e) => setSelectedSpeciality(e.target.value)}
                                    >
                                        {specialities.map(speciality => (
                                            <option key={speciality} value={speciality}>{speciality}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            
                            {/* Conditional display for the doctor list */}
                            {isDataLoading ? (
                                <div className="text-center py-10">
                                    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#019863] mx-auto mb-4"></div>
                                    <p>Loading doctors...</p>
                                </div>
                            ) : filteredDoctors.length === 0 ? (
                                <div className="text-center py-10 bg-gray-50 rounded-lg"><p className="text-gray-500">No doctors found.</p></div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="min-w-full divide-y divide-gray-200">
                                        {/* Table Head */}
                                        <thead className="bg-gray-50">
                                            <tr>
                                                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                                                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">Specialization</th>
                                                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">Experience</th>
                                                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">Contact</th>
                                                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden sm:table-cell">Availability</th>
                                                <th scope="col" className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                                            </tr>
                                        </thead>
                                        {/* Table Body */}
                                        <tbody className="bg-white divide-y divide-gray-200">
                                            {filteredDoctors.map((doctor) => (
                                                <tr key={doctor._id} className="hover:bg-gray-50">
                                                    <td className="px-4 py-4 whitespace-nowrap">
                                                        <div className="flex items-center">
                                                            <div className="flex-shrink-0 h-10 w-10 rounded-full bg-gray-200 flex items-center justify-center relative">
                                                                <Link href={`/dr-patients/${doctor.email}`}>
                                                                    <Image 
                                                                        src={doctor.profilePicture || 'https://placehold.co/40x40/E0E0E0/6C6C6C?text=Dr'} 
                                                                        alt={doctor.name} 
                                                                        fill
                                                                        className="rounded-full object-cover" 
                                                                    />
                                                                </Link>
                                                            </div>
                                                            <div className="ml-4">
                                                                <Link href={`/dr-patients/${doctor.email}`}>
                                                                    <div className="text-sm font-medium text-gray-900 hover:text-[#019863]">{doctor.name}</div>
                                                                </Link>
                                                                <div className="text-sm text-gray-500 md:hidden">{doctor.specialization}</div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-4 whitespace-nowrap hidden md:table-cell"><div className="text-sm text-gray-900">{doctor.specialization}</div></td>
                                                    <td className="px-4 py-4 whitespace-nowrap hidden md:table-cell"><div className="text-sm text-gray-900">{doctor.experience} yrs</div></td>
                                                    <td className="px-4 py-4 whitespace-nowrap hidden lg:table-cell">
                                                        <div className="text-sm text-gray-900">{doctor.email}</div>
                                                        <div className="text-sm text-gray-500">{doctor.phone}</div>
                                                    </td>
                                                    <td className="px-4 py-4 whitespace-nowrap hidden sm:table-cell">
                                                        <div className="text-sm text-gray-900">{doctor.availability?.days?.slice(0, 2).join(', ')}{doctor.availability?.days?.length > 2 && '...'}</div>
                                                    </td>
                                                    <td className="px-4 py-4 whitespace-nowrap text-right text-sm font-medium">
                                                        <div className="flex items-center justify-end space-x-2">
                                                            <Link href={`/edit-dr-profiles/${doctor.email}`}>
                                                                <button className="text-indigo-600 hover:text-indigo-900 p-1 rounded-full hover:bg-indigo-50"><Pencil size={16} /></button>
                                                            </Link>
                                                            <button onClick={() => handleDelete(doctor)} className="text-red-600 hover:text-red-900 p-1 rounded-full hover:bg-red-50"><Trash2 size={16} /></button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                </main>
            </div>
        );
    }
    
    // Render nothing while redirecting or for any other state
    return null;
};

export default ManageDoctors;
