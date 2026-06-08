'use client'
import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import Image from 'next/image';
import { Upload, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { useSession } from 'next-auth/react';
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import Sidebar from '@/components/AdminSidebar';
import Loader from '@/components/Loader';

const DoctorForm = ({ params }) => {
    const { register, handleSubmit, formState: { errors }, reset, setValue, watch } = useForm();
    const { hospCode, isLoading: hospCodeLoading } = useHospCode();
    const router = useRouter();
    const { data: session, status } = useSession();

    // Extract drEmail from params
    const [drEmail, setDrEmail] = useState('');

    // State for Profile Picture
    const [imagePreview, setImagePreview] = useState('');
    const [originalProfilePicture, setOriginalProfilePicture] = useState(''); // Store original URL

    // State for Signature
    const [signaturePreview, setSignaturePreview] = useState('');
    const [originalSignature, setOriginalSignature] = useState(''); // Store original URL

    // General State
    const [uploading, setUploading] = useState(false);
    const [loading, setLoading] = useState(true);

    // Extract drEmail from params
    useEffect(() => {
        if (params?.drEmail) {
            setDrEmail(decodeURIComponent(params.drEmail));
        }
    }, [params]);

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

    const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    
    // Time slot state
    const [startTime, setStartTime] = useState('');
    const [endTime, setEndTime] = useState('');

    const handleAddTimeSlot = () => {
        if (startTime && endTime) {
            const newSlot = `${startTime}-${endTime}`;
            const currentSlots = watch('timeSlots') || [];
            if (!currentSlots.includes(newSlot)) {
                setValue('timeSlots', [...currentSlots, newSlot], { shouldValidate: true });
            }
            setStartTime('');
            setEndTime('');
        }
    };

    const handleRemoveTimeSlot = (slotToRemove) => {
        const currentSlots = watch('timeSlots') || [];
        setValue('timeSlots', currentSlots.filter(slot => slot !== slotToRemove), { shouldValidate: true });
    };

    useEffect(() => {
        const fetchDoctorDetails = async () => {
            if (!drEmail || !hospCode) {
                setLoading(false);
                return;
            }
            setLoading(true);
            try {
                const response = await fetch(`/api/get-single-dr/${hospCode}/${drEmail}`);
                if (!response.ok) {
                    toast.error('Failed to fetch doctor details');
                    return;
                }
                const doctor = await response.json();

                // Set form values
                setValue('name', doctor.data.name);
                setValue('email', doctor.data.email);
                setValue('phone', doctor.data.phone);
                setValue('specialization', doctor.data.specialization);
                setValue('experience', doctor.data.experience);
                setValue('qualification', doctor.data.qualification);
                setValue('fee', doctor.data.fee);

                if (doctor.data.availability) {
                    setValue('availableDays', doctor.data.availability.days);
                    setValue('timeSlots', doctor.data.availability.timeSlots || []);
                }

                // Set image previews and store original URLs for deletion logic
                if (doctor.data.profilePicture) {
                    setImagePreview(doctor.data.profilePicture);
                    setOriginalProfilePicture(doctor.data.profilePicture);
                }
                if (doctor.data.signature) {
                    setSignaturePreview(doctor.data.signature);
                    setOriginalSignature(doctor.data.signature);
                }

            } catch (error) {
                toast.error('Error fetching doctor details');
            } finally {
                setLoading(false);
            }
        };
        fetchDoctorDetails();
    }, [drEmail, hospCode, setValue]);

    /**
     * Extracts the public_id from a Cloudinary URL.
     * @param {string} url - The full Cloudinary URL.
     * @returns {string|null} The public_id or null if not found.
     */
    const getPublicIdFromUrl = (url) => {
        if (!url) return null;
        try {
            // Example: https://res.cloudinary.com/cloud_name/image/upload/v12345/folder/public_id.jpg
            // The public_id is 'folder/public_id'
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
     * @param {string} publicId - The public_id of the asset to delete.
     */
    const deleteFromCloudinary = async (publicId) => {
        if (!publicId) return;
        try {
            console.log(`Attempting to delete image with public_id: ${publicId}`);
            const response = await fetch('/api/cloudinary-delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ public_id: publicId }),
            });
            const data = await response.json();
            if (!response.ok) {
                // Log the error but don't block the user flow.
                // The main operation (DB update) might have succeeded.
                console.error(`Failed to delete Cloudinary image ${publicId}:`, data.message);
                toast.error(`Could not delete old image: ${data.message}`);
            } else {
                console.log(data.message);
            }
        } catch (error) {
            console.error("Error calling Cloudinary delete API:", error);
        }
    };

    /**
     * Uploads a file to Cloudinary.
     * @param {File} file - The file to upload.
     * @returns {Promise<{secure_url: string, public_id: string}>} - The secure URL and public ID of the uploaded file.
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
            throw new Error(data.error.message || 'Cloudinary upload failed');
        }
        return { secure_url: data.secure_url, public_id: data.public_id };
    };

    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => setImagePreview(reader.result);
            reader.readAsDataURL(file);
        }
    };

    const handleSignatureChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => setSignaturePreview(reader.result);
            reader.readAsDataURL(file);
        }
    };

    const onSubmit = async (data) => {
        // Keep track of new uploads for potential rollback on error
        let newProfilePic = null;
        let newSignature = null;

        try {
            setUploading(true);

            let profilePictureUrl = originalProfilePicture;
            let signatureUrl = originalSignature;

            const profileFileInput = document.getElementById('profilePicture');
            const signatureFileInput = document.getElementById('signature');

            // --- Step 1: Upload new images if they exist ---
            if (profileFileInput.files[0]) {
                newProfilePic = await uploadToCloudinary(profileFileInput.files[0]);
                profilePictureUrl = newProfilePic.secure_url;
            }

            if (signatureFileInput.files[0]) {
                newSignature = await uploadToCloudinary(signatureFileInput.files[0]);
                signatureUrl = newSignature.secure_url;
            }

            // --- Step 2: Prepare data and attempt to update the database ---
            const formattedData = {
                ...data,
                availability: {
                    days: Array.isArray(data.availableDays) ? data.availableDays : [],
                    timeSlots: Array.isArray(data.timeSlots) ? data.timeSlots : []
                },
                profilePicture: profilePictureUrl,
                signature: signatureUrl
            };

            const response = await fetch(`/api/get-single-dr/${hospCode}/${drEmail}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formattedData),
            });

            if (!response.ok) {
                const errorData = await response.json();
                // If DB update fails, throw an error to trigger the catch block for rollback
                throw new Error(errorData.message || 'Failed to update doctor');
            }

            // --- Step 3: On successful DB update, delete the OLD images from Cloudinary ---
            if (newProfilePic) {
                const oldPublicId = getPublicIdFromUrl(originalProfilePicture);
                await deleteFromCloudinary(oldPublicId);
            }
            if (newSignature) {
                const oldPublicId = getPublicIdFromUrl(originalSignature);
                await deleteFromCloudinary(oldPublicId);
            }

            toast.success('Doctor updated successfully!');
            router.push('/manage-doctors');

        } catch (error) {
            // --- Step 4 (Rollback): If any error occurred, delete the NEWLY uploaded images ---
            toast.error('Update failed: ' + error.message);
            if (newProfilePic) {
                console.log("Rolling back profile picture upload...");
                await deleteFromCloudinary(newProfilePic.public_id);
            }
            if (newSignature) {
                console.log("Rolling back signature upload...");
                await deleteFromCloudinary(newSignature.public_id);
            }
        } finally {
            setUploading(false);
        }
    };

    if (status === 'loading' || loading || hospCodeLoading) {
        return <Loader variant="fullpage" message="Loading..." submessage="Fetching doctor details securely." />;
    }

    if (!hospCode) {
        return null; // Will redirect via useEffect
    }

    const inputClasses = "w-full px-4 py-3.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#019863] focus:bg-white focus:border-[#019863] transition-all placeholder-gray-400";

    return (
        <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 font-sans">
            <Sidebar userRole={session?.user?.role} activePage="Manage Doctors" />
            <div className="flex-1 bg-white md:bg-gray-50 md:p-6 overflow-x-hidden">
                <div className="max-w-4xl mx-auto md:bg-white md:rounded-[2rem] md:shadow-sm md:border md:border-gray-100 p-5 md:p-8">
                    <div className="mb-6 md:mb-8 border-b border-gray-100 pb-4">
                        <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 tracking-tight">Edit Doctor Profile</h1>
                        <p className="text-sm text-gray-500 mt-1">Update details for Dr. {watch('name') || ''}</p>
                    </div>

                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
                        {/* --- Image Uploads Section --- */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start pb-6">
                            <div className="flex flex-col items-center p-5 bg-gray-50/50 rounded-3xl border border-gray-100">
                                <label className="text-sm font-bold text-gray-900 mb-4">Profile Picture</label>
                                <div className="relative w-32 h-32 md:w-40 md:h-40 mb-4 group">
                                    <div className="w-full h-full rounded-full bg-emerald-50 flex items-center justify-center border-4 border-emerald-100 overflow-hidden shadow-md transition-all group-hover:border-[#019863]">
                                        {imagePreview ? (
                                            <Image src={imagePreview} alt="Profile Preview" fill className="object-cover" />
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
                                            <Image src={signaturePreview} alt="Signature Preview" fill className="object-contain p-2" />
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
                                    <input {...register('name', { required: 'Name is required' })} className={inputClasses} placeholder="Dr. Full Name" />
                                    {errors.name && <p className="text-red-500 text-xs mt-1 pl-1">{errors.name.message}</p>}
                                </div>
                                <div>
                                    <input {...register('email', { required: 'Email is required', pattern: { value: /^\S+@\S+$/i, message: 'Invalid email address' } })} className={inputClasses} placeholder="doctor@hospital.com" />
                                    {errors.email && <p className="text-red-500 text-xs mt-1 pl-1">{errors.email.message}</p>}
                                </div>
                                <div>
                                    <input {...register('phone', { required: 'Phone is required', pattern: { value: /^[0-9]{10}$/, message: 'Invalid phone number' } })} className={inputClasses} placeholder="Mobile Number" />
                                    {errors.phone && <p className="text-red-500 text-xs mt-1 pl-1">{errors.phone.message}</p>}
                                </div>
                                <div>
                                    <input {...register('specialization', { required: 'Specialization is required' })} className={inputClasses} placeholder="Specialization (e.g., Cardiology)" />
                                    {errors.specialization && <p className="text-red-500 text-xs mt-1 pl-1">{errors.specialization.message}</p>}
                                </div>
                                <div>
                                    <input type="number" {...register('experience', { required: 'Experience is required', min: { value: 0, message: 'Experience cannot be negative' } })} className={inputClasses} placeholder="Experience (Years)" />
                                    {errors.experience && <p className="text-red-500 text-xs mt-1 pl-1">{errors.experience.message}</p>}
                                </div>
                                <div>
                                    <input {...register('qualification', { required: 'Qualification is required' })} className={inputClasses} placeholder="Qualification (e.g., MBBS, MD)" />
                                    {errors.qualification && <p className="text-red-500 text-xs mt-1 pl-1">{errors.qualification.message}</p>}
                                </div>
                                <div>
                                    <input type="number" {...register('fee', { required: 'Consultation fee is required', min: { value: 0, message: 'Fee cannot be negative' } })} className={inputClasses} placeholder="Consultation Fee (₹)" />
                                    {errors.fee && <p className="text-red-500 text-xs mt-1 pl-1">{errors.fee.message}</p>}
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
                                            const isChecked = watch('availableDays')?.includes(day);
                                            return (
                                                <label key={day} className={`flex items-center px-4 py-2.5 rounded-xl border cursor-pointer transition-all ${
                                                    isChecked ? 'bg-emerald-50 border-[#019863] shadow-sm ring-1 ring-[#019863]' : 'bg-gray-50 border-gray-200 hover:bg-white hover:border-[#019863]'
                                                }`}>
                                                    <input type="checkbox" {...register('availableDays')} value={day} className="hidden" />
                                                    <span className={`text-sm font-semibold ${isChecked ? 'text-[#019863]' : 'text-gray-700'}`}>{day}</span>
                                                </label>
                                            );
                                        })}
                                    </div>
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
                                            {(watch('timeSlots') || []).map((slot) => (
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
                                </div>
                            </div>
                        </div>

                        {/* --- Submit Button --- */}
                        <div className="pt-8 border-t border-gray-100">
                            <button
                                type="submit"
                                disabled={uploading}
                                className="w-full h-14 md:h-16 rounded-xl md:rounded-2xl shadow-lg shadow-[#019863]/20 bg-[#019863] text-white font-bold text-base md:text-lg hover:bg-[#017a4f] hover:shadow-xl transition-all active:scale-[0.98] disabled:opacity-70 flex items-center justify-center gap-2"
                            >
                                {uploading ? (
                                    <>
                                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        <span>Updating...</span>
                                    </>
                                ) : (
                                    'Update Doctor Profile'
                                )}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default DoctorForm;
