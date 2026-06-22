'use client';

import React, { useState, useEffect } from 'react';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import imageCompression from 'browser-image-compression';
import { useForm } from 'react-hook-form';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
    User,
    ClipboardList,
    Stethoscope,
    Edit,
    UserPlus,

    Upload,
    X,
    CheckCircle,
    AlertCircle
} from "lucide-react";
import Sidebar from '@/components/AdminSidebar'
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import Loader from '@/components/Loader';

const DoctorForm = () => {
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
            specialization: '',
            experience: '',
            qualification: '',
            fee: '',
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

    // Time slot state
    const [startTime, setStartTime] = useState('');
    const [endTime, setEndTime] = useState('');

    const handleAddTimeSlot = () => {
        if (startTime && endTime) {
            const newSlot = `${startTime}-${endTime}`;
            const currentSlots = watch('availability.timeSlots') || [];
            if (!currentSlots.includes(newSlot)) {
                setValue('availability.timeSlots', [...currentSlots, newSlot], { shouldValidate: true });
            }
            setStartTime('');
            setEndTime('');
        }
    };

    const handleRemoveTimeSlot = (slotToRemove) => {
        const currentSlots = watch('availability.timeSlots') || [];
        setValue('availability.timeSlots', currentSlots.filter(slot => slot !== slotToRemove), { shouldValidate: true });
    };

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
     * @param {File} file  The original file.
     * @param {'profile'|'signature'} type  Controls compression aggressiveness.
     */
    const uploadToCloudinary = async (file, type = 'profile') => {
        // Compression options — signatures need lighter touch to preserve fine strokes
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
     * @param {string} public_id The public_id of the image to delete.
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

            // Upload Profile Picture (compressed)
            const imageData = await uploadToCloudinary(selectedFile, 'profile');
            uploadedImagePublicId = imageData.public_id;

            // Upload Signature (lightly compressed to preserve stroke detail)
            const signatureData = await uploadToCloudinary(selectedSignatureFile, 'signature');
            uploadedSignaturePublicId = signatureData.public_id;

            const finalFormData = {
                ...data,
                profilePicture: imageData.secure_url,
                signature: signatureData.secure_url,
                profilePicturePublicId: imageData.public_id,
                signaturePublicId: signatureData.public_id
            };

            // Submit data to backend
            const response = await fetch(`/api/dr-profiles/${hospCode}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(finalFormData),
            });
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || 'Failed to add doctor profile to the database.');
            }

            // SUCCESS

            toast.success('Doctor added successfully!');
            reset();
            setImagePreview('');
            setSelectedFile(null);
            setSignaturePreview('');
            setSelectedSignatureFile(null);

        } catch (error) {
            console.error('Submission error:', error);
            console.error('Submission error:', error);
            toast.error('Error adding doctor: ' + error.message);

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
        return <Loader variant="fullpage" message="Loading Doctor Form..." submessage="Preparing the environment securely." />;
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
            <Sidebar userRole={userRole} activePage="Add Doctor" />
            <div className="flex-1 bg-white md:bg-gray-50 md:p-6 overflow-x-hidden">
                <div className="max-w-4xl mx-auto md:bg-white md:rounded-[2rem] md:shadow-sm md:border md:border-gray-100 p-5 md:p-8">
                    <div className="mb-6 md:mb-8 border-b border-gray-100 pb-4">
                        <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 tracking-tight">Add New Doctor</h1>
                        <p className="text-sm text-gray-500 mt-1">Fill in the details below to register a new specialist.</p>
                    </div>

                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start pb-6">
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
                                    <p className="text-[10px] md:text-xs font-bold text-gray-400 uppercase tracking-widest text-center">Required</p>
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
                                    <p className="text-[10px] md:text-xs font-bold text-gray-400 uppercase tracking-widest text-center mt-2">Required</p>
                                </div>
                            </div>

                            {/* Form fields */}
                            <div className="space-y-6">
                                <h3 className="text-sm md:text-base font-bold text-gray-900 border-b border-gray-100 pb-2">Personal & Professional Details</h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                    <div>
                                        <input
                                            {...register('name', { required: 'Name is required' })}
                                            className={inputClasses}
                                            placeholder="Dr. Full Name"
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
                                            placeholder="Email Address"
                                        />
                                        {errors.email && <p className="text-red-500 text-xs mt-1 pl-1">{errors.email.message}</p>}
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
                                            {...register('specialization', { required: 'Specialization is required' })}
                                            className={inputClasses}
                                            placeholder="Specialization (e.g., Cardiology)"
                                        />
                                        {errors.specialization && <p className="text-red-500 text-xs mt-1 pl-1">{errors.specialization.message}</p>}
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
                                            placeholder="Qualification (e.g., MBBS, MD)"
                                        />
                                        {errors.qualification && <p className="text-red-500 text-xs mt-1 pl-1">{errors.qualification.message}</p>}
                                    </div>

                                    <div>
                                        <input
                                            type="number"
                                            {...register('fee', {
                                                required: 'Consultation fee is required',
                                                min: { value: 0, message: 'Fee cannot be negative' }
                                            })}
                                            className={inputClasses}
                                            placeholder="Consultation Fee (₹)"
                                        />
                                        {errors.fee && <p className="text-red-500 text-xs mt-1 pl-1">{errors.fee.message}</p>}
                                    </div>
                                </div>
                            </div>

                            {/* Availability Section */}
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
                                                )
                                            })}
                                        </div>
                                        {errors.availability?.days && <p className="text-red-500 text-xs mt-1 pl-1">{errors.availability.days.message}</p>}
                                    </div>

                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-3">Time Slots</label>
                                        <div className="flex flex-col gap-4">
                                            <div className="flex gap-3 items-center">
                                                <div className="flex-1">
                                                    <input
                                                        type="time"
                                                        value={startTime}
                                                        onChange={(e) => setStartTime(e.target.value)}
                                                        className={inputClasses}
                                                    />
                                                </div>
                                                <span className="text-gray-500 font-medium">to</span>
                                                <div className="flex-1">
                                                    <input
                                                        type="time"
                                                        value={endTime}
                                                        onChange={(e) => setEndTime(e.target.value)}
                                                        className={inputClasses}
                                                    />
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={handleAddTimeSlot}
                                                    className="px-6 py-3.5 bg-emerald-50 text-[#019863] font-bold rounded-xl hover:bg-emerald-100 transition-colors border border-emerald-200"
                                                >
                                                    Add
                                                </button>
                                            </div>
                                            
                                            <div className="flex flex-wrap gap-3">
                                                {(watch('availability.timeSlots') || []).map((slot) => (
                                                    <div key={slot} className="flex items-center gap-2 px-4 py-2.5 bg-emerald-50 border border-[#019863] rounded-xl shadow-sm ring-1 ring-[#019863]">
                                                        <span className="text-sm font-semibold tracking-wide text-[#019863]">{slot}</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRemoveTimeSlot(slot)}
                                                            className="text-emerald-600 hover:text-emerald-800 focus:outline-none flex items-center justify-center"
                                                        >
                                                            <X size={16} />
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                        {errors.availability?.timeSlots && <p className="text-red-500 text-xs mt-1 pl-1">{errors.availability.timeSlots.message}</p>}
                                    </div>
                                </div>
                            </div>

                            {/* Submit Button */}
                            <div className="pt-8 border-t border-gray-100">
                                <button
                                    type="submit"
                                    disabled={submitLoading}
                                    className="w-full h-14 md:h-16 rounded-xl md:rounded-2xl shadow-lg shadow-[#019863]/20 bg-[#019863] text-white font-bold text-base md:text-lg hover:bg-[#017a4f] hover:shadow-xl transition-all active:scale-[0.98] disabled:opacity-70 flex items-center justify-center gap-2"
                                >
                                    {submitLoading ? (
                                        <>
                                            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                            <span>Processing...</span>
                                        </>
                                    ) : (
                                        'Add Doctor'
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>

            {/* Notification Modal Removed */}
            <ToastContainer position="top-right" autoClose={5000} hideProgressBar={false} newestOnTop={false} closeOnClick rtl={false} pauseOnFocusLoss draggable pauseOnHover />
        </div>
    );
};

export default DoctorForm;
