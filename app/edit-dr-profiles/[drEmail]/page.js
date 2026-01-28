'use client'
import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import Image from 'next/image';
import { Upload } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { useSession } from 'next-auth/react';
import { useHospCode } from '@/app/lib/hooks/useHospCode';

const DoctorForm = ({ params }) => {
    const { register, handleSubmit, formState: { errors }, reset, setValue } = useForm();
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
    const timeSlots = ['09:00-11:00', '11:00-13:00', '14:00-16:00', '16:00-18:00'];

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

                if (doctor.data.availability) {
                    setValue('availableDays', doctor.data.availability.days);
                    const timeSlotsObject = {};
                    doctor.data.availability.timeSlots.forEach(slot => {
                        timeSlotsObject[slot] = true;
                    });
                    setValue('timeSlots', timeSlotsObject);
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
                    timeSlots: Object.keys(data.timeSlots || {}).filter(key => data.timeSlots[key])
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
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#019863] mx-auto mb-4"></div>
                    <p className="text-[#019863] font-semibold text-lg">Loading doctor details...</p>
                </div>
            </div>
        );
    }

    if (!hospCode) {
        return null; // Will redirect via useEffect
    }

    return (
        <div className="min-h-screen bg-white font-sans">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="bg-white rounded-xl shadow-sm p-6">
                    <h1 className="text-2xl font-bold mb-6">Edit Doctor</h1>
                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                        {/* --- Image Uploads Section --- */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center border-b pb-6">
                            <div className="flex flex-col items-center">
                                <label className="block text-sm font-medium text-gray-700 mb-2">Profile Picture</label>
                                <div className="relative w-32 h-32 mb-4">
                                    {imagePreview ? (
                                        <Image src={imagePreview} alt="Profile Preview" fill className="rounded-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full rounded-full bg-[#F4EFE6] flex items-center justify-center">
                                            <Upload size={32} className="text-gray-400" />
                                        </div>
                                    )}
                                </div>
                                <input type="file" id="profilePicture" accept="image/*" onChange={handleImageChange} className="hidden" />
                                <label htmlFor="profilePicture" className="cursor-pointer px-4 py-2 rounded-full bg-[#F4EFE6] text-gray-900 font-semibold hover:bg-[#E9DFCE] transition-colors">
                                    Change Photo
                                </label>
                            </div>
                            <div className="flex flex-col items-center">
                                <label className="block text-sm font-medium text-gray-700 mb-2">Signature</label>
                                <div className="relative w-40 h-28 mb-4 border border-dashed rounded-lg flex items-center justify-center bg-[#F4EFE6]">
                                    {signaturePreview ? (
                                        <Image src={signaturePreview} alt="Signature Preview" fill className="object-contain p-2" />
                                    ) : (
                                        <Upload size={32} className="text-gray-400" />
                                    )}
                                </div>
                                <input type="file" id="signature" accept="image/*" onChange={handleSignatureChange} className="hidden" />
                                <label htmlFor="signature" className="cursor-pointer px-4 py-2 rounded-full bg-[#F4EFE6] text-gray-900 font-semibold hover:bg-[#E9DFCE] transition-colors">
                                    Change Signature
                                </label>
                            </div>
                        </div>

                        {/* --- Form Fields --- */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                                <input {...register('name', { required: 'Name is required' })} className="w-full px-4 py-2 rounded-lg bg-[#F4EFE6] border-none" placeholder="Dr. Full Name" />
                                {errors.name && <p className="text-red-500 text-sm mt-1">{errors.name.message}</p>}
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                                <input {...register('email', { required: 'Email is required', pattern: { value: /^\S+@\S+$/i, message: 'Invalid email address' } })} className="w-full px-4 py-2 rounded-lg bg-[#F4EFE6] border-none" placeholder="doctor@hospital.com" />
                                {errors.email && <p className="text-red-500 text-sm mt-1">{errors.email.message}</p>}
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
                                <input {...register('phone', { required: 'Phone is required', pattern: { value: /^[0-9]{10}$/, message: 'Invalid phone number' } })} className="w-full px-4 py-2 rounded-lg bg-[#F4EFE6] border-none" placeholder="1234567890" />
                                {errors.phone && <p className="text-red-500 text-sm mt-1">{errors.phone.message}</p>}
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Specialization</label>
                                <input {...register('specialization', { required: 'Specialization is required' })} className="w-full px-4 py-2 rounded-lg bg-[#F4EFE6] border-none" placeholder="e.g., Cardiology" />
                                {errors.specialization && <p className="text-red-500 text-sm mt-1">{errors.specialization.message}</p>}
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Experience (Years)</label>
                                <input type="number" {...register('experience', { required: 'Experience is required', min: { value: 0, message: 'Experience cannot be negative' } })} className="w-full px-4 py-2 rounded-lg bg-[#F4EFE6] border-none" placeholder="Years of experience" />
                                {errors.experience && <p className="text-red-500 text-sm mt-1">{errors.experience.message}</p>}
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Qualification</label>
                                <input {...register('qualification', { required: 'Qualification is required' })} className="w-full px-4 py-2 rounded-lg bg-[#F4EFE6] border-none" placeholder="e.g., MBBS, MD" />
                                {errors.qualification && <p className="text-red-500 text-sm mt-1">{errors.qualification.message}</p>}
                            </div>
                        </div>

                        {/* --- Availability Section --- */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Available Days</label>
                            <div className="flex flex-wrap gap-2">
                                {daysOfWeek.map((day) => (
                                    <label key={day} className="flex items-center space-x-2">
                                        <input type="checkbox" {...register('availableDays')} value={day} className="rounded border-gray-300" />
                                        <span className="text-sm">{day}</span>
                                    </label>
                                ))}
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Time Slots</label>
                            <div className="flex flex-wrap gap-2">
                                {timeSlots.map((slot) => (
                                    <label key={slot} className="flex items-center space-x-2">
                                        <input type="checkbox" {...register(`timeSlots.${slot}`)} className="rounded border-gray-300" />
                                        <span className="text-sm">{slot}</span>
                                    </label>
                                ))}
                            </div>
                        </div>

                        {/* --- Submit Button --- */}
                        <div className="flex justify-end">
                            <button type="submit" disabled={uploading} className={`px-6 py-2 rounded-full bg-[#019863] text-white font-semibold hover:bg-[#017a4f] transition-colors ${uploading ? 'opacity-50 cursor-not-allowed' : ''}`}>
                                {uploading ? 'Updating...' : 'Update Doctor'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default DoctorForm;
