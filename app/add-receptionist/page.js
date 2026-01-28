'use client';

import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
    User,
    Upload,
    PhoneCall 
} from "lucide-react";
import Sidebar from '@/components/AdminSidebar';
import { useHospCode } from '@/app/lib/hooks/useHospCode';

const ReceptionistForm = () => {
    const { data: session, status } = useSession();
    const { hospCode, isLoading: hospCodeLoading } = useHospCode();
    const router = useRouter();
    const userRole = session?.user?.role;

    // Check authentication
    useEffect(() => {
        if (status === 'loading') return;
        if (!session || session.user?.role !== 'admin') {
            router.push('/');
        }
    }, [session, status, router]);

    // Check hospital selection
    useEffect(() => {
        if (status === 'loading' || hospCodeLoading) return;
        if (!hospCode) {
            router.push('/hospitals');
        }
    }, [hospCode, hospCodeLoading, status, router]);

    const { register, handleSubmit, formState: { errors }, reset, setValue, watch } = useForm({
        defaultValues: {
            name: '',
            email: '',
            phone: '',
            department: 'Administration', 
            jobTitle: 'Receptionist', 
            experience: '',
            qualification: '',
            availability: {
                days: [],
                timeSlots: []
            }
        }
    });

    // State for Profile Picture
    const [imagePreview, setImagePreview] = useState('');
    const [selectedFile, setSelectedFile] = useState(null);

    // General State
    const [submitLoading, setSubmitLoading] = useState(false);
    const [message, setMessage] = useState(null);

    const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const timeSlots = ['07:00-15:00', '15:00-23:00', '09:00-17:00'];

    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setSelectedFile(file);
            const reader = new FileReader();
            reader.onloadend = () => setImagePreview(reader.result);
            reader.readAsDataURL(file);
        }
    };

    /**
     * Uploads a file to Cloudinary.
     */
    const uploadToCloudinary = async (file) => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('upload_preset', 'doctor_profiles');
        const response = await fetch(`https://api.cloudinary.com/v1_1/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/image/upload`, {
            method: 'POST',
            body: formData,
        });
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error?.message || 'Failed to upload image');
        }
        return data;
    };

    /**
     * Deletes an image from Cloudinary via our API.
     */
    const deleteFromCloudinary = async (public_id) => {
        try {
            console.log(`Attempting to delete image with public_id: ${public_id}`);
            await fetch('/api/cloudinary-delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ public_id }),
            });
            console.log('Successfully rolled back image from Cloudinary.');
        } catch (error) {
            console.error('Error calling the delete API route:', error);
        }
    };

    const handleCheckboxChange = (value, type) => {
        const currentValues = watch(`availability.${type}`) || [];
        const newValues = currentValues.includes(value)
            ? currentValues.filter(item => item !== value)
            : [...currentValues, value];
        setValue(`availability.${type}`, newValues, { shouldValidate: true });
    };

    const onSubmit = async (data) => {
        let uploadedImagePublicId = null;
        let imageData = null; 

        try {
            setMessage(null);
            
            if (!data.availability.days?.length || !data.availability.timeSlots?.length) {
                setMessage({ type: 'error', text: 'Please select at least one day and time slot.' });
                return;
            }

            setSubmitLoading(true);

            // 1. Only upload profile picture if one is selected
            if (selectedFile) {
                imageData = await uploadToCloudinary(selectedFile);
                uploadedImagePublicId = imageData.public_id;
            }

            // 2. Conditionally add profile picture AND FIX EXPERIENCE
            const finalFormData = {
                ...data,
                experience: Number(data.experience),
                
                // Conditionally add profile picture fields
                ...(imageData && {
                    profilePicture: imageData.secure_url,
                    profilePicturePublicId: imageData.public_id,
                })
            };
            
            // 3. Submit data to backend using hospCode from hook
            const response = await fetch(`/api/receptionists/${hospCode}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(finalFormData),
            });
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || 'Failed to add receptionist profile.');
            }

            // --- SUCCESS ---
            setMessage({ type: 'success', text: 'Receptionist added successfully!' });
            reset();
            setImagePreview('');
            setSelectedFile(null);

        } catch (error) {
            console.error('Submission error:', error);
            setMessage({ type: 'error', text: 'Error adding receptionist: ' + error.message });

            // --- ROLLBACK LOGIC ---
            if (uploadedImagePublicId) {
                await deleteFromCloudinary(uploadedImagePublicId);
            }

        } finally {
            setSubmitLoading(false);
        }
    };

    // Loading state
    if (status === 'loading' || hospCodeLoading) {
        return (
            <div className="flex justify-center items-center h-screen">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-[#019863] mx-auto mb-4"></div>
                    <p className="text-xl text-gray-600">Loading...</p>
                </div>
            </div>
        );
    }

    // Not authorized
    if (!session || session.user?.role !== 'admin') {
        return null;
    }

    // No hospital selected
    if (!hospCode) {
        return null;
    }

    return (
        <div className="flex flex-col md:flex-row min-h-screen bg-gray-50">
            <Sidebar userRole={userRole} activePage="Add Receptionist"/>
            <div className="flex-1 bg-white font-sans overflow-x-hidden">
                <div className="max-w-4xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
                    <div className="bg-white rounded-xl shadow-sm p-4 md:p-6">
                        <h1 className="text-xl md:text-2xl font-bold mb-4 md:mb-6">Add New Receptionist</h1>

                        {message && (
                            <div className={`p-3 rounded-md mb-4 ${message.type === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                {message.text}
                            </div>
                        )}

                        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 md:space-y-6">
                            
                            <div className="border-b pb-6 flex justify-center">
                                {/* Profile Picture Upload */}
                                <div className="flex flex-col items-center">
                                    <label className="text-sm font-medium text-gray-700 mb-2">Profile Picture (Optional)</label>
                                    <div className="relative w-24 h-24 md:w-32 md:h-32 mb-4">
                                        {imagePreview ? (
                                            <img src={imagePreview} alt="Profile Preview" className="w-full h-full rounded-full object-cover"/>
                                        ) : (
                                            <div className="w-full h-full rounded-full bg-[#F4EFE6] flex items-center justify-center">
                                                <Upload size={24} className="text-gray-400" />
                                            </div>
                                        )}
                                    </div>
                                    <input type="file" id="profilePicture" accept="image/*" onChange={handleImageChange} className="hidden" />
                                    <label htmlFor="profilePicture" className="cursor-pointer px-3 py-1 rounded-full bg-[#F4EFE6] text-gray-900 text-sm font-semibold hover:bg-[#E9DFCE]">
                                        Select Photo
                                    </label>
                                </div>
                            </div>

                            {/* Form fields */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                                    <input
                                        {...register('name', { required: 'Name is required' })}
                                        className="w-full px-3 py-2 md:px-4 md:py-2 rounded-lg bg-[#F4EFE6] border-none"
                                        placeholder="Full Name"
                                    />
                                    {errors.name && <p className="text-red-500 text-xs md:text-sm mt-1">{errors.name.message}</p>}
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                                    <input
                                        {...register('email', {
                                            required: 'Email is required',
                                            pattern: { value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i, message: 'Invalid email address' }
                                        })}
                                        className="w-full px-3 py-2 md:px-4 md:py-2 rounded-lg bg-[#F4EFE6] border-none"
                                        placeholder="reception@hospital.com"
                                    />
                                    {errors.email && <p className="text-red-500 text-xs md:text-sm mt-1">{errors.email.message}</p>}
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
                                    <input
                                        {...register('phone', {
                                            required: 'Phone is required',
                                            pattern: { value: /^[0-9]{10}$/, message: 'Phone number must be 10 digits' }
                                        })}
                                        className="w-full px-3 py-2 md:px-4 md:py-2 rounded-lg bg-[#F4EFE6] border-none"
                                        placeholder="1234567890"
                                    />
                                    {errors.phone && <p className="text-red-500 text-xs md:text-sm mt-1">{errors.phone.message}</p>}
                                </div>
                                
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
                                    <input
                                        {...register('department', { required: 'Department is required' })}
                                        className="w-full px-3 py-2 md:px-4 md:py-2 rounded-lg bg-[#F4EFE6] border-none"
                                        placeholder="e.g., Administration"
                                    />
                                    {errors.department && <p className="text-red-500 text-xs md:text-sm mt-1">{errors.department.message}</p>}
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Job Title</label>
                                    <input
                                        {...register('jobTitle', { required: 'Job Title is required' })}
                                        className="w-full px-3 py-2 md:px-4 md:py-2 rounded-lg bg-[#F4EFE6] border-none"
                                        placeholder="e.g., Front Desk Receptionist"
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
                                        className="w-full px-3 py-2 md:px-4 md:py-2 rounded-lg bg-[#F4EFE6] border-none"
                                        placeholder="Years of experience"
                                    />
                                    {errors.experience && <p className="text-red-500 text-xs md:text-sm mt-1">{errors.experience.message}</p>}
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Qualification</label>
                                    <input
                                        {...register('qualification', { required: 'Qualification is required' })}
                                        className="w-full px-3 py-2 md:px-4 md:py-2 rounded-lg bg-[#F4EFE6] border-none"
                                        placeholder="e.g., High School Diploma, B.Com"
                                    />
                                    {errors.qualification && <p className="text-red-500 text-xs md:text-sm mt-1">{errors.qualification.message}</p>}
                                </div>
                            </div>

                            {/* Availability Section */}
                            <div className="space-y-3 md:space-y-4">
                                <h2 className="text-md md:text-lg font-semibold">Availability</h2>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Available Days</label>
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-1 md:gap-2">
                                        {daysOfWeek.map((day) => (
                                            <label key={day} className="flex items-center space-x-1 md:space-x-2">
                                                <input
                                                    type="checkbox"
                                                    value={day}
                                                    checked={watch('availability.days')?.includes(day)}
                                                    onChange={() => handleCheckboxChange(day, 'days')}
                                                    className="rounded border-gray-300"
                                                />
                                                <span className="text-xs md:text-sm">{day}</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Time Slots</label>
                                    <div className="grid grid-cols-2 md:flex md:flex-wrap gap-1 md:gap-2">
                                        {timeSlots.map((slot) => (
                                            <label key={slot} className="flex items-center space-x-1 md:space-x-2">
                                                <input
                                                    type="checkbox"
                                                    value={slot}
                                                    checked={watch('availability.timeSlots')?.includes(slot)}
                                                    onChange={() => handleCheckboxChange(slot, 'timeSlots')}
                                                    className="rounded border-gray-300"
                                                />
                                                <span className="text-xs md:text-sm">{slot}</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Submit Button */}
                            <div className="flex justify-end mt-4">
                                <button
                                    type="submit"
                                    disabled={submitLoading}
                                    className={`px-4 py-2 md:px-6 md:py-2 rounded-full bg-[#019863] text-white text-sm md:text-base font-semibold hover:bg-[#017a4f] transition-colors ${submitLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                                >
                                    {submitLoading ? 'Adding...' : 'Add Receptionist'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ReceptionistForm;
