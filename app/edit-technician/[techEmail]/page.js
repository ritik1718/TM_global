'use client';

import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useRouter, useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
    User,
    ClipboardList,
    Wrench,
    Edit,
    UserPlus,
    Upload,
    ArrowLeft
} from "lucide-react";
import Sidebar from '@/components/AdminSidebar';
import Link from 'next/link';
import { useHospCode } from '@/app/lib/hooks/useHospCode';

// Helper component for a styled loading spinner
const Spinner = () => (
    <div className="w-5 h-5 border-t-2 border-white border-solid rounded-full animate-spin"></div>
);

const EditTechnicianForm = () => {
    const { data: session, status } = useSession();
    const { hospCode, isLoading: hospCodeLoading } = useHospCode();
    const router = useRouter();
    const params = useParams();
    const techEmail = params.techEmail;
    const userRole = session?.user?.role;

    // --- State for this page ---
    const [originalTechnician, setOriginalTechnician] = useState(null);
    const [isLoadingData, setIsLoadingData] = useState(true);
    const [submitLoading, setSubmitLoading] = useState(false);
    const [message, setMessage] = useState(null);

    // Image & Signature State
    const [imagePreview, setImagePreview] = useState('');
    const [selectedFile, setSelectedFile] = useState(null);
    const [signaturePreview, setSignaturePreview] = useState('');
    const [selectedSignatureFile, setSelectedSignatureFile] = useState(null);

    // React Hook Form
    const { register, handleSubmit, formState: { errors }, reset, setValue, watch } = useForm();

    // --- 1. Security & Auth Check ---
    useEffect(() => {
        if (status === 'loading') return;
        if (!session || session.user?.role !== 'admin') {
            router.push('/');
        }
    }, [session, status, router]);

    // Check hospital selection
    useEffect(() => {
        if (status === 'loading' || hospCodeLoading) return;
        if (!hospCode && status === 'authenticated') {
            router.push('/hospitals');
        }
    }, [hospCode, hospCodeLoading, status, router]);

    // --- 2. Fetch Existing Technician Data ---
    useEffect(() => {
        if (!hospCode || !techEmail) return;

        const fetchTechnician = async () => {
            setIsLoadingData(true);
            try {
                const response = await fetch(`/api/edit-technician/${hospCode}/${techEmail}`);
                const result = await response.json();

                if (!response.ok) {
                    throw new Error(result.message || 'Failed to fetch technician data.');
                }
                
                // On success, populate the form
                const technicianData = result.data;
                setOriginalTechnician(technicianData);
                
                // Use reset() to populate all form fields at once
                reset(technicianData);

                // Manually set previews for existing images
                if (technicianData.profilePicture) {
                    setImagePreview(technicianData.profilePicture);
                }
                if (technicianData.signature) {
                    setSignaturePreview(technicianData.signature);
                }

                setMessage(null);
            } catch (error) {
                console.error("Fetch error:", error);
                setMessage({ type: 'error', text: error.message });
            } finally {
                setIsLoadingData(false);
            }
        };

        fetchTechnician();
    }, [hospCode, techEmail, reset]);

    // --- 3. Image & Cloudinary Logic ---
    
    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setSelectedFile(file);
            const reader = new FileReader();
            reader.onloadend = () => setImagePreview(reader.result);
            reader.readAsDataURL(file);
        }
    };

    const handleSignatureChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setSelectedSignatureFile(file);
            const reader = new FileReader();
            reader.onloadend = () => setSignaturePreview(reader.result);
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
        if (!response.ok) {
            throw new Error(data.error?.message || 'Failed to upload image');
        }
        return data;
    };

    const deleteFromCloudinary = async (public_id) => {
        try {
            console.log(`Attempting to delete image with public_id: ${public_id}`);
            const response = await fetch('/api/cloudinary-delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ public_id }),
            });
            const data = await response.json();
            if (!response.ok) {
                console.error('Failed to delete image from Cloudinary:', data.message);
            } else {
                console.log('Successfully deleted image from Cloudinary:', data.message);
            }
        } catch (error) {
            console.error('Error calling the delete API route:', error);
        }
    };

    // Checkbox helper
    const handleCheckboxChange = (value, type) => {
        const currentValues = watch(`availability.${type}`) || [];
        const newValues = currentValues.includes(value)
            ? currentValues.filter(item => item !== value)
            : [...currentValues, value];
        setValue(`availability.${type}`, newValues, { shouldValidate: true });
    };

    // --- 4. Submit (Update) Logic ---
    const onSubmit = async (data) => {
        if (!data.availability.days?.length || !data.availability.timeSlots?.length) {
            setMessage({ type: 'error', text: 'Please select at least one day and time slot.' });
            return;
        }

        setSubmitLoading(true);
        setMessage(null);

        let updatePayload = { ...data };
        let newImagePublicId = null;
        let newSignaturePublicId = null;

        try {
            // --- UPLOAD PROCESS WITH REPLACEMENT & ROLLBACK ---

            // 1. Handle Profile Picture (if a new one was selected)
            if (selectedFile) {
                const imageData = await uploadToCloudinary(selectedFile);
                updatePayload.profilePicture = imageData.secure_url;
                updatePayload.profilePicturePublicId = imageData.public_id;
                newImagePublicId = imageData.public_id;
            }

            // 2. Handle Signature (if a new one was selected)
            if (selectedSignatureFile) {
                const signatureData = await uploadToCloudinary(selectedSignatureFile);
                updatePayload.signature = signatureData.secure_url;
                updatePayload.signaturePublicId = signatureData.public_id;
                newSignaturePublicId = signatureData.public_id;
            }
            
            // 3. Submit updated data to backend
            const response = await fetch(`/api/edit-technician/${hospCode}/${techEmail}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updatePayload),
            });
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || 'Failed to update technician in the database.');
            }

            // --- SUCCESS ---
            setMessage({ type: 'success', text: 'Technician updated successfully!' });

            // 4. Clean up old Cloudinary images *after* successful DB update
            if (selectedFile && originalTechnician.profilePicturePublicId) {
                await deleteFromCloudinary(originalTechnician.profilePicturePublicId);
            }
            if (selectedSignatureFile && originalTechnician.signaturePublicId) {
                await deleteFromCloudinary(originalTechnician.signaturePublicId);
            }

            // Redirect back to the list page after a short delay
            setTimeout(() => {
                router.push('/owner');
            }, 2000);

        } catch (error) {
            console.error('Submission error:', error);
            setMessage({ type: 'error', text: 'Error updating technician: ' + error.message });

            // --- ROLLBACK LOGIC ---
            if (newImagePublicId) {
                await deleteFromCloudinary(newImagePublicId);
            }
            if (newSignaturePublicId) {
                await deleteFromCloudinary(newSignaturePublicId);
            }

        } finally {
            setSubmitLoading(false);
        }
    };

    // --- 5. Render Logic ---
    
    // Show main loading screen while authenticating
    if (status === 'loading' || hospCodeLoading || !session || session.user?.role !== 'admin') {
        return (
            <div className="flex justify-center items-center h-screen">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#019863] mx-auto mb-4"></div>
                    <p>Loading or redirecting...</p>
                </div>
            </div>
        );
    }

    // No hospital selected
    if (!hospCode) {
        return null; // Will redirect via useEffect
    }

    // Show form-specific loading state while fetching technician data
    if (isLoadingData) {
        return (
            <div className="flex flex-col md:flex-row min-h-screen bg-gray-50">
                <Sidebar userRole={userRole} activePage="Technicians" />
                <div className="flex-1 flex justify-center items-center">
                    <div className="text-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#019863] mx-auto mb-4"></div>
                        <p>Loading technician data...</p>
                    </div>
                </div>
            </div>
        );
    }

    // Constants for form
    const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const timeSlots = ['08:00-16:00', '16:00-23:00', '23:00-08:00', '09:00-17:00'];

    return (
        <div className="flex flex-col md:flex-row min-h-screen bg-gray-50">
            <Sidebar userRole={userRole} activePage="Technicians"/> 
            <div className="flex-1 bg-white font-sans overflow-x-hidden">
                <div className="max-w-4xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
                    <div className="bg-white rounded-xl shadow-sm p-4 md:p-6">
                        
                        <div className="flex items-center justify-between mb-4 md:mb-6">
                            <Link
                                href="/owner"
                                className="text-gray-500 hover:text-gray-700 flex items-center"
                            >
                                <ArrowLeft size={18} className="mr-1" />
                                Back
                            </Link>
                            <h1 className="text-xl md:text-2xl font-bold">Edit Technician</h1>
                            <div className="w-20"></div>
                        </div>

                        {message && (
                            <div className={`p-3 rounded-md mb-4 ${message.type === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                {message.text}
                            </div>
                        )}

                        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 md:space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center border-b pb-6">
                                {/* Profile Picture Upload */}
                                <div className="flex flex-col items-center">
                                    <label className="text-sm font-medium text-gray-700 mb-2">Profile Picture</label>
                                    <div className="relative w-24 h-24 md:w-32 md:h-32 mb-4">
                                        {imagePreview ? (
                                            <img src={imagePreview} alt="Profile Preview" className="w-full h-full rounded-full object-cover"/>
                                        ) : (
                                            <div className="w-full h-full rounded-full bg-[#F4EFE6] flex items-center justify-center"><Upload size={24} className="text-gray-400" /></div>
                                        )}
                                    </div>
                                    <input type="file" id="profilePicture" accept="image/*" onChange={handleImageChange} className="hidden" />
                                    <label htmlFor="profilePicture" className="cursor-pointer px-3 py-1 rounded-full bg-[#F4EFE6] text-gray-900 text-sm font-semibold hover:bg-[#E9DFCE]">
                                        {selectedFile ? "File Selected" : "Change Photo"}
                                    </label>
                                </div>

                                {/* Signature Upload */}
                                <div className="flex flex-col items-center">
                                    <label className="text-sm font-medium text-gray-700 mb-2">Signature</label>
                                    <div className="relative w-32 h-24 mb-4 border border-dashed rounded-lg flex items-center justify-center bg-[#F4EFE6]">
                                        {signaturePreview ? (
                                            <img src={signaturePreview} alt="Signature Preview" className="w-full h-full object-contain p-1"/>
                                        ) : (
                                            <Upload size={24} className="text-gray-400" />
                                        )}
                                    </div>
                                    <input type="file" id="signature" accept="image/*" onChange={handleSignatureChange} className="hidden" />
                                    <label htmlFor="signature" className="cursor-pointer px-3 py-1 rounded-full bg-[#F4EFE6] text-gray-900 text-sm font-semibold hover:bg-[#E9DFCE]">
                                        {selectedSignatureFile ? "File Selected" : "Change Signature"}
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
                                            pattern: {
                                                value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                                                message: 'Invalid email address',
                                            },
                                        })}
                                        className="w-full px-3 py-2 md:px-4 md:py-2 rounded-lg bg-[#F4EFE6] border-none"
                                        placeholder="technician@hospital.com"
                                    />
                                    {errors.email && <p className="text-red-500 text-xs md:text-sm mt-1">{errors.email.message}</p>}
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Employee ID</label>
                                    <input
                                        {...register('employeeId')}
                                        className="w-full px-3 py-2 md:px-4 md:py-2 rounded-lg bg-[#F4EFE6] border-none"
                                        placeholder="e.g., TCH-1001"
                                    />
                                    {errors.employeeId && <p className="text-red-500 text-xs md:text-sm mt-1">{errors.employeeId.message}</p>}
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
                                        placeholder="e.g., Radiology, Laboratory"
                                    />
                                    {errors.department && <p className="text-red-500 text-xs md:text-sm mt-1">{errors.department.message}</p>}
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Job Title</label>
                                    <input
                                        {...register('jobTitle', { required: 'Job Title is required' })}
                                        className="w-full px-3 py-2 md:px-4 md:py-2 rounded-lg bg-[#F4EFE6] border-none"
                                        placeholder="e.g., MRI Technician, Phlebotomist"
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
                                        placeholder="e.g., ARRT (R), ASCP"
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
                                                    {...register('availability.days')}
                                                    onChange={() => handleCheckboxChange(day, 'days')}
                                                    checked={watch('availability.days')?.includes(day) || false}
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
                                                    {...register('availability.timeSlots')}
                                                    onChange={() => handleCheckboxChange(slot, 'timeSlots')}
                                                    checked={watch('availability.timeSlots')?.includes(slot) || false}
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
                                    disabled={submitLoading || isLoadingData}
                                    className={`flex justify-center items-center px-4 py-2 md:px-6 md:py-2 rounded-full bg-[#019863] text-white text-sm md:text-base font-semibold hover:bg-[#017a4f] transition-colors ${submitLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                                >
                                    {submitLoading ? <Spinner /> : 'Update Technician'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default EditTechnicianForm;
