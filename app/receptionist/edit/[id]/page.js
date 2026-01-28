'use client';

import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useRouter, useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
    Upload,
    ArrowLeft
} from "lucide-react";
import Sidebar from '@/components/AdminSidebar';
import Link from 'next/link';
import { useHospCode } from '@/app/lib/hooks/useHospCode';

const EditReceptionistPage = () => {
    const { data: session, status } = useSession();
    const { hospCode, isLoading: hospCodeLoading } = useHospCode();
    const router = useRouter();
    const params = useParams(); 
    
    // --- CHANGE 1: Use ID instead of Email ---
    // We assume the route is /edit-receptionist/[id] where id is the MongoDB _id
    const receptionistId = params.id;

    const userRole = session?.user?.role;

    // --- State Management ---
    const [isLoadingData, setIsLoadingData] = useState(true);
    const [submitLoading, setSubmitLoading] = useState(false);
    const [message, setMessage] = useState(null);
    const [imagePreview, setImagePreview] = useState('');
    const [selectedFile, setSelectedFile] = useState(null);
    const [existingProfilePic, setExistingProfilePic] = useState('');

    const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const timeSlots = ['07:00-15:00', '15:00-23:00', '09:00-17:00'];

    const { register, handleSubmit, formState: { errors }, reset, setValue, watch } = useForm({
        defaultValues: {
            name: '',
            email: '',
            phone: '',
            department: '', 
            jobTitle: '', 
            experience: 0,
            qualification: '',
            availability: {
                days: [],
                timeSlots: []
            }
        }
    });

    // --- 1. Auth Check & Data Fetching ---
    useEffect(() => {
        if (status === 'loading') return;
        if (!session || session.user?.role !== 'admin') {
            router.push('/');
            return;
        }
    }, [session, status, router]);

    // Hospital selection check
    useEffect(() => {
        if (status === 'loading' || hospCodeLoading) return;
        if (!hospCode && status === 'authenticated') {
            router.push('/hospitals');
        }
    }, [hospCode, hospCodeLoading, status, router]);

    // Fetch receptionist data
    useEffect(() => {
        const fetchReceptionistData = async () => {
            if (!hospCode || !receptionistId) return;

            try {
                // --- CHANGE 2: GET by ID ---
                // Matches GET /api/receptionists/profile/[id]
                const response = await fetch(`/api/receptionists/profile/${receptionistId}`);
                const result = await response.json();

                if (!response.ok) {
                    throw new Error(result.message || 'Failed to fetch data');
                }

                const data = result.data;

                // Populate Form
                reset({
                    name: data.name,
                    email: data.email, // Email is still fetched to display, but not used for lookup
                    phone: data.phone,
                    department: data.department,
                    jobTitle: data.jobTitle,
                    experience: data.experience,
                    qualification: data.qualification,
                    availability: data.availability || { days: [], timeSlots: [] }
                });

                // Handle Image Preview
                if (data.profilePicture) {
                    setImagePreview(data.profilePicture);
                    setExistingProfilePic(data.profilePicture);
                }

            } catch (error) {
                console.error("Fetch error:", error);
                setMessage({ type: 'error', text: 'Could not load receptionist data. ' + error.message });
            } finally {
                setIsLoadingData(false);
            }
        };

        if (status === 'authenticated' && hospCode && receptionistId) {
            fetchReceptionistData();
        }
    }, [session, status, hospCode, receptionistId, reset]);

    // --- 2. Image Handlers ---
    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setSelectedFile(file);
            const reader = new FileReader();
            reader.onloadend = () => setImagePreview(reader.result);
            reader.readAsDataURL(file);
        }
    };

    const uploadToCloudinary = async (file) => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('upload_preset', 'doctor_profiles'); 
        
        const response = await fetch(`https://api.cloudinary.com/v1_1/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/image/upload`, {
            method: 'POST',
            body: formData,
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error?.message || 'Failed to upload image');
        return data;
    };

    const handleCheckboxChange = (value, type) => {
        const currentValues = watch(`availability.${type}`) || [];
        const newValues = currentValues.includes(value)
            ? currentValues.filter(item => item !== value)
            : [...currentValues, value];
        setValue(`availability.${type}`, newValues, { shouldValidate: true });
    };

    // --- 3. Submit Handler (PUT) ---
    const onSubmit = async (data) => {
        let imageData = null;

        try {
            setMessage(null);
            
            if (!data.availability.days?.length || !data.availability.timeSlots?.length) {
                setMessage({ type: 'error', text: 'Please select at least one day and time slot.' });
                return;
            }

            setSubmitLoading(true);

            // Handle Image Upload if changed
            if (selectedFile) {
                imageData = await uploadToCloudinary(selectedFile);
            }

            // Construct Payload
            const updatePayload = {
                ...data,
                experience: Number(data.experience),
                // Only include profilePicture if a new one was uploaded
                ...(imageData && {
                    profilePicture: imageData.secure_url,
                    profilePicturePublicId: imageData.public_id,
                })
            };

            // --- CHANGE 3: PUT by ID ---
            // Matches PUT /api/receptionists/profile/[id]
            const response = await fetch(`/api/receptionists/profile/${receptionistId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updatePayload),
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || 'Failed to update profile.');
            }

            setMessage({ type: 'success', text: 'Receptionist profile updated successfully!' });
            
            // Optional: Redirect after delay
            setTimeout(() => router.push('/manage-staff'), 2000);

        } catch (error) {
            console.error('Update error:', error);
            setMessage({ type: 'error', text: 'Error updating receptionist: ' + error.message });
        } finally {
            setSubmitLoading(false);
        }
    };

    if (status === 'loading' || isLoadingData || hospCodeLoading) {
        return (
            <div className="flex justify-center items-center h-screen">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#019863] mx-auto mb-4"></div>
                    <p>Loading receptionist data...</p>
                </div>
            </div>
        );
    }

    if (!hospCode) {
        return null; // Will redirect via useEffect
    }

    return (
        <div className="flex flex-col md:flex-row min-h-screen bg-gray-50">
            <Sidebar userRole={userRole} activePage="Receptionists" />
            <div className="flex-1 bg-white font-sans overflow-x-hidden">
                <div className="max-w-4xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
                    
                    {/* Back Button */}
                    <div className="mb-6">
                        <Link href="/manage-staff" className="flex items-center text-gray-600 hover:text-gray-900 transition">
                            <ArrowLeft size={20} className="mr-2" />
                            Back to Staff Management
                        </Link>
                    </div>

                    <div className="bg-white rounded-xl shadow-sm p-4 md:p-6 border border-gray-100">
                        <h1 className="text-xl md:text-2xl font-bold mb-4 md:mb-6 text-gray-800">Edit Receptionist Profile</h1>

                        {message && (
                            <div className={`p-3 rounded-md mb-4 ${message.type === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                {message.text}
                            </div>
                        )}

                        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 md:space-y-6">
                            
                            {/* Profile Picture Section */}
                            <div className="border-b pb-6 flex justify-center">
                                <div className="flex flex-col items-center">
                                    <label className="text-sm font-medium text-gray-700 mb-2">Profile Picture</label>
                                    <div className="relative w-24 h-24 md:w-32 md:h-32 mb-4">
                                        {imagePreview ? (
                                            <img src={imagePreview} alt="Profile Preview" className="w-full h-full rounded-full object-cover border border-gray-200"/>
                                        ) : (
                                            <div className="w-full h-full rounded-full bg-[#F4EFE6] flex items-center justify-center">
                                                <Upload size={24} className="text-gray-400" />
                                            </div>
                                        )}
                                    </div>
                                    <input type="file" id="profilePicture" accept="image/*" onChange={handleImageChange} className="hidden" />
                                    <label htmlFor="profilePicture" className="cursor-pointer px-4 py-1.5 rounded-full bg-[#F4EFE6] text-gray-900 text-sm font-semibold hover:bg-[#E9DFCE] transition-colors">
                                        Change Photo
                                    </label>
                                </div>
                            </div>

                            {/* Form Fields Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                                    <input
                                        {...register('name', { required: 'Name is required' })}
                                        className="w-full px-3 py-2 md:px-4 md:py-2 rounded-lg bg-[#F4EFE6] border-none focus:ring-2 focus:ring-[#019863] outline-none transition"
                                        placeholder="Full Name"
                                    />
                                    {errors.name && <p className="text-red-500 text-xs md:text-sm mt-1">{errors.name.message}</p>}
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Email (Read Only)</label>
                                    <input
                                        {...register('email')}
                                        disabled
                                        className="w-full px-3 py-2 md:px-4 md:py-2 rounded-lg bg-gray-200 text-gray-500 border-none cursor-not-allowed"
                                        title="Email cannot be changed"
                                    />
                                    <p className="text-xs text-gray-400 mt-1">Email identifies the account and cannot be changed.</p>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
                                    <input
                                        {...register('phone', {
                                            required: 'Phone is required',
                                            pattern: { value: /^[0-9]{10}$/, message: 'Phone number must be 10 digits' }
                                        })}
                                        className="w-full px-3 py-2 md:px-4 md:py-2 rounded-lg bg-[#F4EFE6] border-none focus:ring-2 focus:ring-[#019863] outline-none transition"
                                        placeholder="1234567890"
                                    />
                                    {errors.phone && <p className="text-red-500 text-xs md:text-sm mt-1">{errors.phone.message}</p>}
                                </div>
                                
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
                                    <input
                                        {...register('department', { required: 'Department is required' })}
                                        className="w-full px-3 py-2 md:px-4 md:py-2 rounded-lg bg-[#F4EFE6] border-none focus:ring-2 focus:ring-[#019863] outline-none transition"
                                    />
                                    {errors.department && <p className="text-red-500 text-xs md:text-sm mt-1">{errors.department.message}</p>}
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Job Title</label>
                                    <input
                                        {...register('jobTitle', { required: 'Job Title is required' })}
                                        className="w-full px-3 py-2 md:px-4 md:py-2 rounded-lg bg-[#F4EFE6] border-none focus:ring-2 focus:ring-[#019863] outline-none transition"
                                    />
                                    {errors.jobTitle && <p className="text-red-500 text-xs md:text-sm mt-1">{errors.jobTitle.message}</p>}
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Experience (Years)</label>
                                    <input
                                        type="number"
                                        {...register('experience', {
                                            required: 'Experience is required',
                                            min: { value: 0, message: 'Experience cannot be negative' }
                                        })}
                                        className="w-full px-3 py-2 md:px-4 md:py-2 rounded-lg bg-[#F4EFE6] border-none focus:ring-2 focus:ring-[#019863] outline-none transition"
                                    />
                                    {errors.experience && <p className="text-red-500 text-xs md:text-sm mt-1">{errors.experience.message}</p>}
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Qualification</label>
                                    <input
                                        {...register('qualification', { required: 'Qualification is required' })}
                                        className="w-full px-3 py-2 md:px-4 md:py-2 rounded-lg bg-[#F4EFE6] border-none focus:ring-2 focus:ring-[#019863] outline-none transition"
                                    />
                                    {errors.qualification && <p className="text-red-500 text-xs md:text-sm mt-1">{errors.qualification.message}</p>}
                                </div>
                            </div>

                            {/* Availability Section */}
                            <div className="space-y-3 md:space-y-4 pt-4 border-t">
                                <h2 className="text-md md:text-lg font-semibold text-gray-800">Availability</h2>
                                
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Available Days</label>
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                                        {daysOfWeek.map((day) => (
                                            <label key={day} className="flex items-center space-x-2 cursor-pointer p-2 rounded hover:bg-gray-50 transition">
                                                <input
                                                    type="checkbox"
                                                    value={day}
                                                    checked={watch('availability.days')?.includes(day)}
                                                    onChange={() => handleCheckboxChange(day, 'days')}
                                                    className="rounded border-gray-300 text-[#019863] focus:ring-[#019863]"
                                                />
                                                <span className="text-sm text-gray-700">{day}</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Time Slots</label>
                                    <div className="flex flex-wrap gap-3">
                                        {timeSlots.map((slot) => (
                                            <label key={slot} className="flex items-center space-x-2 cursor-pointer p-2 rounded hover:bg-gray-50 transition">
                                                <input
                                                    type="checkbox"
                                                    value={slot}
                                                    checked={watch('availability.timeSlots')?.includes(slot)}
                                                    onChange={() => handleCheckboxChange(slot, 'timeSlots')}
                                                    className="rounded border-gray-300 text-[#019863] focus:ring-[#019863]"
                                                />
                                                <span className="text-sm text-gray-700">{slot}</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Submit Button */}
                            <div className="flex justify-end mt-6 pt-4 border-t">
                                <Link href="/manage-staff" className="mr-4 px-4 py-2 rounded-full text-gray-600 hover:bg-gray-100 transition flex items-center">
                                    Cancel
                                </Link>
                                <button
                                    type="submit"
                                    disabled={submitLoading}
                                    className={`px-6 py-2 rounded-full bg-[#019863] text-white font-semibold shadow-md hover:bg-[#017a4f] transition-all transform hover:scale-[1.02] ${submitLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                                >
                                    {submitLoading ? 'Updating...' : 'Update Receptionist'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default EditReceptionistPage;
