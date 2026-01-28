'use client'
import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useForm } from "react-hook-form";
import { Upload } from 'lucide-react';
import { useSession } from 'next-auth/react';
import { toast } from 'react-hot-toast';
import { useHospCode } from '@/app/lib/hooks/useHospCode';

const EditCustomer = ({ params }) => {
    const { data: session, status } = useSession();
    const { hospCode, isLoading: hospCodeLoading } = useHospCode();
    const router = useRouter();
    const { register, handleSubmit, reset, setValue, formState: { errors } } = useForm();

    // Extract editId from params
    const [editId, setEditId] = useState('');

    // State for image handling
    const [imagePreview, setImagePreview] = useState('');
    const [originalProfilePicture, setOriginalProfilePicture] = useState('');
    const [selectedFile, setSelectedFile] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [loading, setLoading] = useState(true);

    // Extract editId from params
    useEffect(() => {
        if (params?.editId) {
            setEditId(decodeURIComponent(params.editId));
        }
    }, [params]);

    // Check authentication and authorization
    useEffect(() => {
        if (status === 'loading') return;
        if (!session || (session.user?.role !== 'admin' && session.user?.role !== 'doctor')) {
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

    useEffect(() => {
        const getCustomerById = async () => {
            if (!editId || !hospCode) {
                setLoading(false);
                return;
            }
            setLoading(true);
            try {
                const res = await fetch(`/api/${hospCode}/${editId}`, { method: 'GET' });
                const data = await res.json();

                if (data.customer) {
                    const customer = data.customer;
                    setValue('gender', customer.gender);
                    setValue('name', customer.name);
                    setValue('email', customer.email);
                    setValue('phone', customer.phone);
                    setValue('localaddress', customer.localaddress);
                    setValue('city', customer.city);
                    setValue('state', customer.state);
                    setValue('dob', customer.dob.split('T')[0]);
                    setValue('allergy', customer.allergy);
                    if (customer.profilePicture) {
                        setImagePreview(customer.profilePicture);
                        setOriginalProfilePicture(customer.profilePicture);
                    }
                } else {
                    toast.error("Customer not found.");
                }
            } catch (error) {
                console.log(error.message);
                toast.error("Failed to fetch customer details.");
            } finally {
                setLoading(false);
            }
        };
        getCustomerById();
    }, [editId, hospCode, setValue]);

    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setSelectedFile(file);
            const reader = new FileReader();
            reader.onloadend = () => {
                setImagePreview(reader.result);
            };
            reader.readAsDataURL(file);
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
            console.log(`Attempting to delete image with public_id: ${publicId}`);
            const response = await fetch('/api/cloudinary-delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ public_id: publicId }),
            });
            const data = await response.json();
            if (!response.ok) {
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
     * Uploads a file to Cloudinary and returns its secure URL and public ID.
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
            throw new Error(data.error.message || 'Failed to upload image');
        }
        return { secure_url: data.secure_url, public_id: data.public_id };
    };

    const UpdateCustomer = async (data) => {
        let newProfilePic = null;
        setUploading(true);

        try {
            let profilePictureUrl = originalProfilePicture;

            // Step 1: Upload new image if selected
            if (selectedFile) {
                newProfilePic = await uploadToCloudinary(selectedFile);
                profilePictureUrl = newProfilePic.secure_url;
            }

            // Step 2: Attempt to update the database
            const res = await fetch(`/api/${hospCode}/${editId}`, {
                method: 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ ...data, profilePicture: profilePictureUrl })
            });

            const details = await res.json();
            if (!res.ok || details.error) {
                throw new Error(details.error || 'Failed to update customer');
            }

            // Step 3: On successful DB update, delete the OLD image
            if (newProfilePic) {
                const oldPublicId = getPublicIdFromUrl(originalProfilePicture);
                await deleteFromCloudinary(oldPublicId);
            }

            toast.success(details.message || 'Customer updated successfully!');
            router.push('/owner');

        } catch (error) {
            // Step 4 (Rollback): If any error occurred, delete the NEWLY uploaded image
            toast.error('Update failed: ' + error.message);
            if (newProfilePic) {
                console.log("Rolling back profile picture upload...");
                await deleteFromCloudinary(newProfilePic.public_id);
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
                    <p className="text-[#019863] font-semibold text-lg">Loading Customer Details...</p>
                </div>
            </div>
        )
    }

    // Authorization check
    if (status === 'unauthenticated' || (session && session.user?.role !== 'admin' && session.user?.role !== 'doctor')) {
        router.push('/');
        return null;
    }

    // No hospital selected
    if (!hospCode) {
        return null; // Will redirect via useEffect
    }

    return (
        <div className="min-h-screen bg-white">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
                <header className="py-6">
                    <h1 className="text-3xl md:text-4xl font-bold text-[#1C160C] tracking-tight">
                        Patient Information
                    </h1>
                </header>

                <form className="space-y-6 pb-12" onSubmit={handleSubmit(UpdateCustomer)}>
                    <div className="flex flex-col items-center mb-6">
                        <div className="relative w-32 h-32 mb-4">
                            {imagePreview ? (
                                <Image
                                    src={imagePreview}
                                    alt="Profile Preview"
                                    fill
                                    className="rounded-full object-cover"
                                />
                            ) : (
                                <div className="w-full h-full rounded-full bg-[#F4EFE6] flex items-center justify-center">
                                    <Upload size={32} className="text-gray-400" />
                                </div>
                            )}
                        </div>
                        <input
                            type="file"
                            id="profilePicture"
                            accept="image/*"
                            onChange={handleImageChange}
                            className="hidden"
                        />
                        <label
                            htmlFor="profilePicture"
                            className={`cursor-pointer px-4 py-2 rounded-full bg-[#F4EFE6] text-gray-900 font-semibold hover:bg-[#E9DFCE] transition-colors ${uploading ? 'opacity-50 cursor-not-allowed' : ''}`}
                        >
                            {uploading ? 'Uploading...' : 'Change Photo'}
                        </label>
                    </div>

                    <div className="grid grid-cols-1 gap-6">
                        <input
                            className="w-full px-4 py-3 rounded-xl border border-[#E9DFCE] focus:border-[#E9DFCE] focus:outline-none focus:ring-0 text-[#1C160C] placeholder-[#A18249]"
                            type="text"
                            placeholder="Enter your full name"
                            {...register('name', {
                                required: { value: true, message: 'This field is required' },
                                minLength: { value: 3, message: 'Min length for name is 3' },
                                maxLength: { value: 30, message: 'Max length for length is 30' }
                            })}
                        />
                        {errors.name && <p className="text-red-500 text-sm">{errors.name.message}</p>}

                        <div className="flex flex-col sm:flex-row gap-4 p-4 rounded-xl border border-[#E9DFCE]">
                            <label className="inline-flex items-center">
                                <input
                                    type="radio"
                                    value="male"
                                    className="mr-2"
                                    {...register("gender", { required: true })}
                                />
                                <span className="text-[#1C160C]">Male</span>
                            </label>
                            <label className="inline-flex items-center">
                                <input
                                    type="radio"
                                    value="female"
                                    className="mr-2"
                                    {...register("gender", { required: true })}
                                />
                                <span className="text-[#1C160C]">Female</span>
                            </label>
                        </div>
                        {errors.gender && <p className="text-red-500 text-sm">This field is required.</p>}

                        <div className="space-y-2">
                            <label className="block text-[#1C160C] font-medium">Date of Birth</label>
                            <input
                                className="w-full px-4 py-3 rounded-xl border border-[#E9DFCE] focus:border-[#E9DFCE] focus:outline-none focus:ring-0 text-[#1C160C]"
                                type="date"
                                {...register('dob', { required: { value: true, message: 'This field is required' } })}
                            />
                            {errors.dob && <p className="text-red-500 text-sm">{errors.dob.message}</p>}
                        </div>

                        <input
                            className="w-full px-4 py-3 rounded-xl border border-[#E9DFCE] bg-gray-100"
                            type="email"
                            disabled
                            {...register('email')}
                        />
                        
                        <input
                            className="w-full px-4 py-3 rounded-xl border border-[#E9DFCE] focus:border-[#E9DFCE] focus:outline-none focus:ring-0 text-[#1C160C] placeholder-[#A18249]"
                            type="number"
                            placeholder="Enter your Phone number"
                            {...register('phone', {
                                required: { value: true, message: 'This field is required' },
                                minLength: { value: 10, message: 'Phone No must be in 10 digit' },
                                maxLength: { value: 10, message: 'Phone No must be in 10 digit' }
                            })}
                        />
                        {errors.phone && <p className="text-red-500 text-sm">{errors.phone.message}</p>}

                        <textarea
                            className="w-full px-4 py-3 rounded-xl border border-[#E9DFCE] focus:border-[#E9DFCE] focus:outline-none focus:ring-0 text-[#1C160C] placeholder-[#A18249]"
                            placeholder="Enter your local address"
                            rows="3"
                            {...register('localaddress', {
                                required: { value: true, message: 'This field is required' },
                                minLength: { value: 8, message: 'Min length for address is 8' },
                                maxLength: { value: 150, message: 'Max length for address is 150' }
                            })}
                        />
                        {errors.localaddress && <p className="text-red-500 text-sm">{errors.localaddress.message}</p>}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                            <div>
                                <input
                                    className="w-full px-4 py-3 rounded-xl border border-[#E9DFCE] focus:border-[#E9DFCE] focus:outline-none focus:ring-0 text-[#1C160C] placeholder-[#A18249]"
                                    type="text"
                                    placeholder="Enter your city"
                                    {...register('city', {
                                        required: { value: true, message: 'This field is required' },
                                        minLength: { value: 2, message: 'Min length for city is 2' },
                                        maxLength: { value: 15, message: 'Max length for city is 15' }
                                    })}
                                />
                                {errors.city && <p className="text-red-500 text-sm">{errors.city.message}</p>}
                            </div>
                            <div>
                                <input
                                    className="w-full px-4 py-3 rounded-xl border border-[#E9DFCE] focus:border-[#E9DFCE] focus:outline-none focus:ring-0 text-[#1C160C] placeholder-[#A18249]"
                                    type="text"
                                    placeholder="Enter your state"
                                    {...register('state', {
                                        required: { value: true, message: 'This field is required' },
                                        minLength: { value: 2, message: 'Min length for state is 2' },
                                        maxLength: { value: 15, message: 'Max length for state is 15' }
                                    })}
                                />
                                {errors.state && <p className="text-red-500 text-sm">{errors.state.message}</p>}
                            </div>
                        </div>

                        <textarea
                            className="w-full px-4 py-3 rounded-xl border border-[#E9DFCE] focus:border-[#E9DFCE] focus:outline-none focus:ring-0 text-[#1C160C] placeholder-[#A18249]"
                            placeholder="Allergic to any medicines and if so (Mention details)"
                            rows="3"
                            {...register('allergy')}
                        />
                        {errors.allergy && <p className="text-red-500 text-sm">{errors.allergy.message}</p>}
                    </div>

                    <div className="flex justify-center sm:justify-start">
                        <button
                            type="submit"
                            disabled={uploading}
                            className={`px-8 py-3 rounded-full bg-[#019863] text-white font-bold hover:bg-[#018756] transition-colors duration-200 ${uploading ? 'opacity-50 cursor-not-allowed' : ''}`}
                        >
                            {uploading ? 'Updating...' : 'Submit'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default EditCustomer;
