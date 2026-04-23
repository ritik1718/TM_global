'use client';

import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useRouter, useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { Upload, ArrowLeft } from "lucide-react";
import Sidebar from '@/components/AdminSidebar';
import Link from 'next/link';
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import Loader from '@/components/Loader';

const EditReceptionistPage = () => {
    const { data: session, status } = useSession();
    const { hospCode, isLoading: hospCodeLoading } = useHospCode();
    const router = useRouter();
    const params = useParams();

    // We assume the route is /receptionist/edit/[id] where id is the MongoDB _id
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
                // GET by ID — Matches GET /api/receptionists/profile/[id]
                const response = await fetch(`/api/receptionists/profile/${receptionistId}`);
                const result = await response.json();

                if (!response.ok) {
                    throw new Error(result.message || 'Failed to fetch data');
                }

                const data = result.data;

                // Populate Form
                reset({
                    name: data.name,
                    email: data.email,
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

            // PUT by ID — Matches PUT /api/receptionists/profile/[id]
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

            // Redirect after delay
            setTimeout(() => router.push('/manage-staff'), 2000);

        } catch (error) {
            console.error('Update error:', error);
            setMessage({ type: 'error', text: 'Error updating receptionist: ' + error.message });
        } finally {
            setSubmitLoading(false);
        }
    };

    // --- Render: Auth / HospCode loading ---
    if (status === 'loading' || hospCodeLoading) {
        return <Loader variant="fullpage" message="Loading..." submessage="Preparing secure receptionist module." />;
    }

    if (!session || session.user?.role !== 'admin') return null;
    if (!hospCode) return null;

    const inputClasses = "w-full px-4 py-3.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#019863] focus:bg-white focus:border-[#019863] transition-all placeholder-gray-400";
    const disabledInputClasses = "w-full px-4 py-3.5 bg-gray-100 border border-gray-200 rounded-xl text-sm text-gray-400 cursor-not-allowed";

    return (
        <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 font-sans">
            <Sidebar userRole={userRole} activePage="Receptionists" />
            <div className="flex-1 bg-white md:bg-gray-50 md:p-6 overflow-x-hidden">
                <div className="max-w-4xl mx-auto md:bg-white md:rounded-[2rem] md:shadow-sm md:border md:border-gray-100 p-5 md:p-8">

                    {/* --- Header --- */}
                    <div className="mb-6 md:mb-8 border-b border-gray-100 pb-4">
                        <Link
                            href="/manage-staff"
                            className="inline-flex items-center gap-1.5 text-sm text-gray-400 hover:text-[#019863] transition-colors mb-3 font-medium"
                        >
                            <ArrowLeft size={15} />
                            Back to Staff Management
                        </Link>
                        <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 tracking-tight">Edit Receptionist Profile</h1>
                        <p className="text-sm text-gray-500 mt-1">Update the details below for this receptionist.</p>
                    </div>

                    {/* --- Data loading state --- */}
                    {isLoadingData ? (
                        <Loader variant="section" message="Loading receptionist data..." submessage="Please wait while we fetch the profile." />
                    ) : (
                        <>
                            {/* --- Message Banner --- */}
                            {message && (
                                <div className={`p-4 rounded-xl mb-6 font-medium text-sm border ${message.type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-red-50 text-red-800 border-red-200'}`}>
                                    {message.text}
                                </div>
                            )}

                            <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">

                                {/* --- Profile Picture Upload --- */}
                                <div className="flex justify-center">
                                    <div className="flex flex-col items-center p-5 bg-gray-50/50 rounded-3xl border border-gray-100 w-full max-w-xs">
                                        <label className="text-sm font-bold text-gray-900 mb-4">Profile Picture</label>
                                        <div className="relative w-32 h-32 md:w-40 md:h-40 mb-4 group">
                                            <div className="w-full h-full rounded-full bg-emerald-50 flex items-center justify-center border-4 border-emerald-100 overflow-hidden shadow-md transition-all group-hover:border-[#019863]">
                                                {imagePreview ? (
                                                    <img src={imagePreview} alt="Profile Preview" className="w-full h-full object-cover" />
                                                ) : (
                                                    <div className="text-center text-emerald-400">
                                                        <Upload size={32} />
                                                    </div>
                                                )}
                                            </div>
                                            <input type="file" id="profilePicture" accept="image/*" onChange={handleImageChange} className="hidden" />
                                            <label htmlFor="profilePicture" className="absolute bottom-2 right-2 bg-[#019863] text-white p-2.5 rounded-full cursor-pointer shadow-lg hover:bg-[#017a4f] transition-colors border-2 border-white">
                                                <Upload size={16} />
                                            </label>
                                        </div>
                                        <p className="text-[10px] md:text-xs font-bold text-gray-400 uppercase tracking-widest text-center">
                                            {selectedFile ? 'New photo selected ✓' : 'Click icon to change'}
                                        </p>
                                    </div>
                                </div>

                                {/* --- Form Fields --- */}
                                <div className="space-y-6">
                                    <h3 className="text-sm md:text-base font-bold text-gray-900 border-b border-gray-100 pb-2">Personal & Professional Details</h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                        <div>
                                            <input
                                                {...register('name', { required: 'Name is required' })}
                                                className={inputClasses}
                                                placeholder="Full Name"
                                            />
                                            {errors.name && <p className="text-red-500 text-xs mt-1 pl-1">{errors.name.message}</p>}
                                        </div>

                                        <div>
                                            <input
                                                {...register('email')}
                                                disabled
                                                className={disabledInputClasses}
                                                title="Email identifies the account and cannot be changed"
                                            />
                                            <p className="text-xs text-gray-400 mt-1 pl-1">Email cannot be changed.</p>
                                        </div>

                                        <div>
                                            <input
                                                {...register('phone', {
                                                    required: 'Phone is required',
                                                    pattern: { value: /^[0-9]{10}$/, message: 'Phone number must be 10 digits' }
                                                })}
                                                className={inputClasses}
                                                placeholder="Mobile Number"
                                            />
                                            {errors.phone && <p className="text-red-500 text-xs mt-1 pl-1">{errors.phone.message}</p>}
                                        </div>

                                        <div>
                                            <input
                                                {...register('department', { required: 'Department is required' })}
                                                className={inputClasses}
                                                placeholder="Department (e.g., Front Desk)"
                                            />
                                            {errors.department && <p className="text-red-500 text-xs mt-1 pl-1">{errors.department.message}</p>}
                                        </div>

                                        <div>
                                            <input
                                                {...register('jobTitle', { required: 'Job Title is required' })}
                                                className={inputClasses}
                                                placeholder="Job Title"
                                            />
                                            {errors.jobTitle && <p className="text-red-500 text-xs mt-1 pl-1">{errors.jobTitle.message}</p>}
                                        </div>

                                        <div>
                                            <input
                                                type="number"
                                                {...register('experience', {
                                                    required: 'Experience is required',
                                                    min: { value: 0, message: 'Experience cannot be negative' }
                                                })}
                                                className={inputClasses}
                                                placeholder="Experience (Years)"
                                            />
                                            {errors.experience && <p className="text-red-500 text-xs mt-1 pl-1">{errors.experience.message}</p>}
                                        </div>

                                        <div className="sm:col-span-2">
                                            <input
                                                {...register('qualification', { required: 'Qualification is required' })}
                                                className={inputClasses}
                                                placeholder="Qualification"
                                            />
                                            {errors.qualification && <p className="text-red-500 text-xs mt-1 pl-1">{errors.qualification.message}</p>}
                                        </div>
                                    </div>
                                </div>

                                {/* --- Availability Section --- */}
                                <div className="space-y-6">
                                    <h3 className="text-sm md:text-base font-bold text-gray-900 border-b border-gray-100 pb-2">Availability</h3>
                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-sm font-semibold text-gray-700 mb-3">Available Days</label>
                                            <div className="flex flex-wrap gap-2 md:gap-3">
                                                {daysOfWeek.map((day) => {
                                                    const isChecked = watch('availability.days')?.includes(day);
                                                    return (
                                                        <label key={day} className={`flex items-center px-3 py-2 md:px-4 md:py-2.5 rounded-xl border cursor-pointer transition-all ${
                                                            isChecked ? 'bg-emerald-50 border-[#019863] shadow-sm ring-1 ring-[#019863]' : 'bg-gray-50 border-gray-200 hover:bg-white hover:border-[#019863]'
                                                        }`}>
                                                            <input
                                                                type="checkbox"
                                                                value={day}
                                                                checked={isChecked}
                                                                onChange={() => handleCheckboxChange(day, 'days')}
                                                                className="hidden"
                                                            />
                                                            <span className={`text-xs md:text-sm font-semibold ${isChecked ? 'text-[#019863]' : 'text-gray-700'}`}>{day}</span>
                                                        </label>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-sm font-semibold text-gray-700 mb-3">Time Slots</label>
                                            <div className="flex flex-wrap gap-2 md:gap-3">
                                                {timeSlots.map((slot) => {
                                                    const isChecked = watch('availability.timeSlots')?.includes(slot);
                                                    return (
                                                        <label key={slot} className={`flex items-center px-3 py-2 md:px-4 md:py-2.5 rounded-xl border cursor-pointer transition-all ${
                                                            isChecked ? 'bg-emerald-50 border-[#019863] shadow-sm ring-1 ring-[#019863]' : 'bg-gray-50 border-gray-200 hover:bg-white hover:border-[#019863]'
                                                        }`}>
                                                            <input
                                                                type="checkbox"
                                                                value={slot}
                                                                checked={isChecked}
                                                                onChange={() => handleCheckboxChange(slot, 'timeSlots')}
                                                                className="hidden"
                                                            />
                                                            <span className={`text-xs md:text-sm font-semibold tracking-wide ${isChecked ? 'text-[#019863]' : 'text-gray-700'}`}>{slot}</span>
                                                        </label>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* --- Action Buttons (matching edit-dr style) --- */}
                                <div className="pt-8 border-t border-gray-100 flex flex-col sm:flex-row gap-3">
                                    <Link
                                        href="/manage-staff"
                                        className="flex-1 h-14 md:h-16 rounded-xl md:rounded-2xl border-2 border-gray-200 text-gray-600 font-bold text-base md:text-lg hover:bg-gray-50 hover:border-gray-300 transition-all active:scale-[0.98] flex items-center justify-center"
                                    >
                                        Cancel
                                    </Link>
                                    <button
                                        type="submit"
                                        disabled={submitLoading}
                                        className="flex-1 h-14 md:h-16 rounded-xl md:rounded-2xl shadow-lg shadow-[#019863]/20 bg-[#019863] text-white font-bold text-base md:text-lg hover:bg-[#017a4f] hover:shadow-xl transition-all active:scale-[0.98] disabled:opacity-70 flex items-center justify-center gap-2"
                                    >
                                        {submitLoading ? (
                                            <>
                                                <Loader variant="button" />
                                                <span>Updating...</span>
                                            </>
                                        ) : (
                                            'Update Receptionist'
                                        )}
                                    </button>
                                </div>
                            </form>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default EditReceptionistPage;
