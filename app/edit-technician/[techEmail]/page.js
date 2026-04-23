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

    // Constants for form
    const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const timeSlots = ['08:00-16:00', '16:00-23:00', '23:00-08:00', '09:00-17:00'];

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
                router.push('/manage-staff');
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

    // Show main loading screen while authenticating or loading hospCode
    if (status === 'loading' || hospCodeLoading) {
        return <Loader variant="fullpage" message="Loading..." submessage="Preparing secure technician module." />;
    }

    if (!session || session.user?.role !== 'admin') return null;
    if (!hospCode) return null;

    const inputClasses = "w-full px-4 py-3.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#019863] focus:bg-white focus:border-[#019863] transition-all placeholder-gray-400";

    return (
        <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 font-sans">
            <Sidebar userRole={userRole} activePage="Technicians" />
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
                        <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 tracking-tight">Edit Technician Profile</h1>
                        <p className="text-sm text-gray-500 mt-1">Update the details below for this technician.</p>
                    </div>

                    {/* --- Data Loading State --- */}
                    {isLoadingData ? (
                        <Loader variant="section" message="Loading technician data..." submessage="Please wait while we fetch the profile." />
                    ) : (
                        <>
                            {/* --- Message Banner --- */}
                            {message && (
                                <div className={`p-4 rounded-xl mb-6 font-medium text-sm border ${message.type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-red-50 text-red-800 border-red-200'}`}>
                                    {message.text}
                                </div>
                            )}

                            <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">

                                {/* --- Image Uploads Section --- */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 md:gap-8 items-start pb-2">
                                    {/* Profile Picture Upload */}
                                    <div className="flex flex-col items-center p-5 bg-gray-50/50 rounded-3xl border border-gray-100">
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

                                    {/* Signature Upload */}
                                    <div className="flex flex-col items-center p-5 bg-gray-50/50 rounded-3xl border border-gray-100">
                                        <label className="text-sm font-bold text-gray-900 mb-4">Digital Signature</label>
                                        <div className="relative w-full max-w-[200px] h-32 mb-4 group">
                                            <div className="w-full h-full rounded-xl bg-emerald-50 flex items-center justify-center border-2 border-dashed border-emerald-200 overflow-hidden shadow-inner transition-all group-hover:border-[#019863]">
                                                {signaturePreview ? (
                                                    <img src={signaturePreview} alt="Signature Preview" className="w-full h-full object-contain p-2" />
                                                ) : (
                                                    <div className="text-center text-emerald-400 flex flex-col items-center gap-2">
                                                        <Upload size={24} />
                                                        <span className="text-xs font-medium">Upload Image</span>
                                                    </div>
                                                )}
                                            </div>
                                            <input type="file" id="signature" accept="image/*" onChange={handleSignatureChange} className="hidden" />
                                            <label htmlFor="signature" className="absolute -bottom-3 -right-3 bg-[#019863] text-white p-2.5 rounded-full cursor-pointer shadow-lg hover:bg-[#017a4f] transition-colors border-2 border-white">
                                                <Upload size={16} />
                                            </label>
                                        </div>
                                        <p className="text-[10px] md:text-xs font-bold text-gray-400 uppercase tracking-widest text-center mt-2">
                                            {selectedSignatureFile ? 'New signature selected ✓' : 'Click icon to change'}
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
                                                {...register('email', {
                                                    required: 'Email is required',
                                                    pattern: {
                                                        value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                                                        message: 'Invalid email address',
                                                    },
                                                })}
                                                className={inputClasses}
                                                placeholder="technician@hospital.com"
                                            />
                                            {errors.email && <p className="text-red-500 text-xs mt-1 pl-1">{errors.email.message}</p>}
                                        </div>

                                        <div>
                                            <input
                                                {...register('employeeId')}
                                                className={inputClasses}
                                                placeholder="Employee ID (e.g., TCH-1001)"
                                            />
                                            {errors.employeeId && <p className="text-red-500 text-xs mt-1 pl-1">{errors.employeeId.message}</p>}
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
                                                placeholder="Department (e.g., Radiology)"
                                            />
                                            {errors.department && <p className="text-red-500 text-xs mt-1 pl-1">{errors.department.message}</p>}
                                        </div>

                                        <div>
                                            <input
                                                {...register('jobTitle', { required: 'Job Title is required' })}
                                                className={inputClasses}
                                                placeholder="Job Title (e.g., MRI Technician)"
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

                                        <div>
                                            <input
                                                {...register('qualification', { required: 'Qualification is required' })}
                                                className={inputClasses}
                                                placeholder="Qualification (e.g., ARRT (R))"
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
                                                    const isChecked = watch('availability.days')?.includes(day) || false;
                                                    return (
                                                        <label key={day} className={`flex items-center px-3 py-2 md:px-4 md:py-2.5 rounded-xl border cursor-pointer transition-all ${
                                                            isChecked ? 'bg-emerald-50 border-[#019863] shadow-sm ring-1 ring-[#019863]' : 'bg-gray-50 border-gray-200 hover:bg-white hover:border-[#019863]'
                                                        }`}>
                                                            <input
                                                                type="checkbox"
                                                                value={day}
                                                                {...register('availability.days')}
                                                                onChange={() => handleCheckboxChange(day, 'days')}
                                                                checked={isChecked}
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
                                                    const isChecked = watch('availability.timeSlots')?.includes(slot) || false;
                                                    return (
                                                        <label key={slot} className={`flex items-center px-3 py-2 md:px-4 md:py-2.5 rounded-xl border cursor-pointer transition-all ${
                                                            isChecked ? 'bg-emerald-50 border-[#019863] shadow-sm ring-1 ring-[#019863]' : 'bg-gray-50 border-gray-200 hover:bg-white hover:border-[#019863]'
                                                        }`}>
                                                            <input
                                                                type="checkbox"
                                                                value={slot}
                                                                {...register('availability.timeSlots')}
                                                                onChange={() => handleCheckboxChange(slot, 'timeSlots')}
                                                                checked={isChecked}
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
                                        disabled={submitLoading || isLoadingData}
                                        className="flex-1 h-14 md:h-16 rounded-xl md:rounded-2xl shadow-lg shadow-[#019863]/20 bg-[#019863] text-white font-bold text-base md:text-lg hover:bg-[#017a4f] hover:shadow-xl transition-all active:scale-[0.98] disabled:opacity-70 flex items-center justify-center gap-2"
                                    >
                                        {submitLoading ? (
                                            <>
                                                <Loader variant="button" />
                                                <span>Updating...</span>
                                            </>
                                        ) : (
                                            'Update Technician'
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

export default EditTechnicianForm;
