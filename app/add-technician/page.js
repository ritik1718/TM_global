'use client';

import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
    User,
    ClipboardList,
    Wrench,
    Edit,
    UserPlus,
    Upload
} from "lucide-react";
import Sidebar from '@/components/AdminSidebar';
import Loader from '@/components/Loader';
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import imageCompression from 'browser-image-compression';

const TechnicianForm = () => {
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
            employeeId: '',
            phone: '',
            department: '',
            jobTitle: '',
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

    // State for Signature
    const [signaturePreview, setSignaturePreview] = useState('');
    const [selectedSignatureFile, setSelectedSignatureFile] = useState(null);

    // General State
    const [submitLoading, setSubmitLoading] = useState(false);

    const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const timeSlots = ['08:00-16:00', '16:00-23:00', '23:00-08:00', '09:00-17:00'];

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

    /**
     * Compresses then uploads a file to Cloudinary.
     * @param {'profile'|'signature'} type  Controls compression aggressiveness.
     */
    const uploadToCloudinary = async (file, type = 'profile') => {
        const options = type === 'signature'
            ? { maxSizeMB: 1, maxWidthOrHeight: 1200, initialQuality: 0.9, useWebWorker: true }
            : { maxSizeMB: 0.8, maxWidthOrHeight: 1920, initialQuality: 0.85, useWebWorker: true };

        const compressed = file.size / 1024 / 1024 > options.maxSizeMB
            ? await imageCompression(file, options)
            : file;

        const formData = new FormData();
        formData.append('file', compressed);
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
     * Deletes an image from Cloudinary using our custom API route.
     */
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
                console.log('Successfully rolled back image from Cloudinary:', data.message);
            }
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
        let uploadedSignaturePublicId = null;

        try {
            if (!selectedFile) {
                toast.error('Please select a profile picture.');
                return;
            }
            if (!selectedSignatureFile) {
                toast.error('Please select a signature image.');
                return;
            }
            if (!data.availability.days?.length || !data.availability.timeSlots?.length) {
                toast.error('Please select at least one day and time slot.');
                return;
            }

            setSubmitLoading(true);
            const toastId = toast.loading('Uploading files…');

            // Upload Profile Picture (compressed)
            const imageData = await uploadToCloudinary(selectedFile, 'profile');
            uploadedImagePublicId = imageData.public_id;

            // Upload Signature (lightly compressed)
            const signatureData = await uploadToCloudinary(selectedSignatureFile, 'signature');
            uploadedSignaturePublicId = signatureData.public_id;

            const finalFormData = {
                ...data,
                profilePicture: imageData.secure_url,
                signature: signatureData.secure_url,
                profilePicturePublicId: imageData.public_id,
                signaturePublicId: signatureData.public_id
            };
            
            // Submit data to backend using hospCode from hook
            const response = await fetch(`/api/technicians/${hospCode}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(finalFormData),
            });
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || 'Failed to add technician profile to the database.');
            }

            // SUCCESS
            toast.update(toastId, { render: 'Technician added successfully!', type: 'success', isLoading: false, autoClose: 3500 });
            reset();
            setImagePreview('');
            setSelectedFile(null);
            setSignaturePreview('');
            setSelectedSignatureFile(null);

        } catch (error) {
            console.error('Submission error:', error);
            toast.error('Error adding technician: ' + error.message);

            // ROLLBACK
            if (uploadedImagePublicId) {
                await deleteFromCloudinary(uploadedImagePublicId);
            }
            if (uploadedSignaturePublicId) {
                await deleteFromCloudinary(uploadedSignaturePublicId);
            }

        } finally {
            setSubmitLoading(false);
        }
    };

    // Loading state
    if (status === 'loading' || hospCodeLoading) {
        return <Loader variant="fullpage" message="Loading..." submessage="Preparing secure technician module." />;
    }

    // Not authorized
    if (!session || session.user?.role !== 'admin') {
        return null;
    }

    // No hospital selected
    if (!hospCode) {
        return null;
    }

    const inputClasses = "w-full px-4 py-3.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#019863] focus:bg-white focus:border-[#019863] transition-all placeholder-gray-400";

    return (
        <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 font-sans">
            <ToastContainer position="top-center" autoClose={3500} hideProgressBar theme="colored" style={{ zIndex: 9999 }} />
            <Sidebar userRole={userRole} activePage="Add Technician" />
            <div className="flex-1 bg-white md:bg-gray-50 md:p-6 overflow-x-hidden">
                <div className="max-w-4xl mx-auto md:bg-white md:rounded-[2rem] md:shadow-sm md:border md:border-gray-100 p-5 md:p-8">
                    <div className="mb-6 md:mb-8 border-b border-gray-100 pb-4">
                        <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 tracking-tight">Add New Technician</h1>
                        <p className="text-sm text-gray-500 mt-1">Register a new technician to your hospital's staff network.</p>
                    </div>

                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
                        {/* --- Image Uploads Section --- */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start pb-6">
                            <div className="flex flex-col items-center p-5 bg-gray-50/50 rounded-3xl border border-gray-100">
                                <label className="text-sm font-bold text-gray-900 mb-4">Profile Picture</label>
                                <div className="relative w-32 h-32 md:w-40 md:h-40 mb-4 group">
                                    <div className="w-full h-full rounded-full bg-emerald-50 flex items-center justify-center border-4 border-emerald-100 overflow-hidden shadow-md transition-all group-hover:border-[#019863]">
                                        {imagePreview ? (
                                            <img src={imagePreview} alt="Profile Preview" className="w-full h-full object-cover"/>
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
                            </div>

                            <div className="flex flex-col items-center p-5 bg-gray-50/50 rounded-3xl border border-gray-100">
                                <label className="text-sm font-bold text-gray-900 mb-4">Digital Signature</label>
                                <div className="relative w-full max-w-[200px] h-32 mb-4 group">
                                    <div className="w-full h-full rounded-xl bg-emerald-50 flex items-center justify-center border-2 border-dashed border-emerald-200 overflow-hidden shadow-inner transition-all group-hover:border-[#019863]">
                                        {signaturePreview ? (
                                            <img src={signaturePreview} alt="Signature Preview" className="w-full h-full object-contain p-2"/>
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
                            </div>
                        </div>

                        {/* --- Form Fields --- */}
                        <div className="space-y-6">
                            <h3 className="text-sm md:text-base font-bold text-gray-900 border-b border-gray-100 pb-2">Personal & Professional Details</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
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
                                            pattern: { value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i, message: 'Invalid email address' }
                                        })}
                                        className={inputClasses}
                                        placeholder="technician@hospital.com"
                                    />
                                    {errors.email && <p className="text-red-500 text-xs mt-1 pl-1">{errors.email.message}</p>}
                                </div>

                                <div>
                                    <input
                                        {...register('employeeId', { required: 'Employee ID is required' })}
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
                                    <div className="flex flex-wrap gap-3">
                                        {daysOfWeek.map((day) => {
                                            const isChecked = watch('availability.days')?.includes(day);
                                            return (
                                                <label key={day} className={`flex items-center px-4 py-2.5 rounded-xl border cursor-pointer transition-all ${
                                                    isChecked ? 'bg-emerald-50 border-[#019863] shadow-sm ring-1 ring-[#019863]' : 'bg-gray-50 border-gray-200 hover:bg-white hover:border-[#019863]'
                                                }`}>
                                                    <input
                                                        type="checkbox"
                                                        value={day}
                                                        checked={isChecked}
                                                        onChange={() => handleCheckboxChange(day, 'days')}
                                                        className="hidden"
                                                    />
                                                    <span className={`text-sm font-semibold ${isChecked ? 'text-[#019863]' : 'text-gray-700'}`}>{day}</span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                    {errors.availability?.days && <p className="text-red-500 text-xs mt-1 pl-1">{errors.availability.days.message}</p>}
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-3">Time Slots</label>
                                    <div className="flex flex-wrap gap-3">
                                        {timeSlots.map((slot) => {
                                            const isChecked = watch('availability.timeSlots')?.includes(slot);
                                            return (
                                                <label key={slot} className={`flex items-center px-4 py-2.5 rounded-xl border cursor-pointer transition-all ${
                                                    isChecked ? 'bg-emerald-50 border-[#019863] shadow-sm ring-1 ring-[#019863]' : 'bg-gray-50 border-gray-200 hover:bg-white hover:border-[#019863]'
                                                }`}>
                                                    <input
                                                        type="checkbox"
                                                        value={slot}
                                                        checked={isChecked}
                                                        onChange={() => handleCheckboxChange(slot, 'timeSlots')}
                                                        className="hidden"
                                                    />
                                                    <span className={`text-sm font-semibold tracking-wide ${isChecked ? 'text-[#019863]' : 'text-gray-700'}`}>{slot}</span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                    {errors.availability?.timeSlots && <p className="text-red-500 text-xs mt-1 pl-1">{errors.availability.timeSlots.message}</p>}
                                </div>
                            </div>
                        </div>

                        {/* --- Submit Button --- */}
                        <div className="pt-8 border-t border-gray-100">
                            <button
                                type="submit"
                                disabled={submitLoading}
                                className="w-full h-14 md:h-16 rounded-xl md:rounded-2xl shadow-lg shadow-[#019863]/20 bg-[#019863] text-white font-bold text-base md:text-lg hover:bg-[#017a4f] hover:shadow-xl transition-all active:scale-[0.98] disabled:opacity-70 flex items-center justify-center gap-2"
                            >
                                {submitLoading ? (
                                    <>
                                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        <span>Adding Technician...</span>
                                    </>
                                ) : (
                                    'Register Technician'
                                )}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
);
};

export default TechnicianForm;
