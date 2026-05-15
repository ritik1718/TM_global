'use client'
import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useForm } from "react-hook-form";
import { Upload, AlertCircle, User, Calendar as CalendarIcon, Phone, MapPin, Activity, Check } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import Loader from '@/components/Loader';

const EditCustomer = ({ params }) => {
    // Safely unwrap params (handles both Next.js 14 objects and Next.js 15 promises)
    const resolvedParams = params && typeof params.then === 'function' ? React.use(params) : params;
    const { editId } = resolvedParams;
    const { hospCode, isLoading: hospCodeLoading } = useHospCode();
    const router = useRouter();
    const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm();

    // State for image handling
    const [imagePreview, setImagePreview] = useState('');
    const [originalProfilePicture, setOriginalProfilePicture] = useState('');
    const [selectedFile, setSelectedFile] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [loading, setLoading] = useState(true);

    // Check hospital selection
    useEffect(() => {
        if (hospCodeLoading) return;
        if (!hospCode) {
            router.push('/hospitals');
        }
    }, [hospCode, hospCodeLoading, router]);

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
            router.push('/Dashboard');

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
    
    const inputClasses = "w-full pl-11 pr-4 py-3.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:bg-white focus:border-emerald-400 transition-all placeholder-gray-400";

    if (loading || hospCodeLoading) {
        return <Loader variant="fullpage" message="Loading Customer Details…" submessage="Preparing patient information securely." />;
    }

    if (!hospCode) {
        return null; // Will redirect via useEffect
    }

    return (
        <div className="min-h-screen bg-white font-sans pb-24">
            {/* ── Page header ── */}
            <div className="bg-emerald-50/40 border-b border-emerald-100 pb-6 pt-8 md:pt-12 px-4 sticky top-0 z-20 backdrop-blur-md">
                <div className="max-w-4xl mx-auto flex items-center justify-between">
                    <div>
                        <p className="inline-block border border-emerald-200 bg-white/60 text-emerald-600 font-semibold text-[10px] px-2.5 py-0.5 rounded-full tracking-widest uppercase mb-1.5 md:mb-3">
                            Patient Management
                        </p>
                        <h1 className="text-2xl md:text-4xl font-extrabold text-gray-900 leading-tight tracking-tight">
                            Edit Patient Information
                        </h1>
                    </div>
                </div>
            </div>

            <main className="px-4 pt-6 md:pt-10 flex justify-center pb-12">
                <div className="w-full max-w-4xl">
                    <form className="flex flex-col md:flex-row gap-8 lg:gap-12 items-start" onSubmit={handleSubmit(UpdateCustomer)}>
                        {/* --- LEFT COLUMN: Upload --- */}
                        <div className="w-full md:w-72 lg:w-80 shrink-0 space-y-8 bg-gray-50/50 md:bg-transparent rounded-3xl md:rounded-none p-5 md:p-0 border border-gray-100 md:border-transparent">
                            <div className="flex flex-col items-center">
                                <div className="relative w-32 h-32 md:w-40 md:h-40 mb-4 group">
                                    <div className="w-full h-full rounded-full bg-emerald-50 flex items-center justify-center border-4 border-emerald-100 overflow-hidden shadow-md transition-all group-hover:border-emerald-300">
                                        {imagePreview ? (
                                            <Image src={imagePreview} alt="Preview" fill className="object-cover" />
                                        ) : (
                                            <div className="text-center text-emerald-400">
                                                <Upload className="w-8 h-8 md:w-10 md:h-10 mx-auto" />
                                            </div>
                                        )}
                                    </div>
                                    <input type="file" id="profilePicture" accept="image/*" onChange={handleImageChange} className="hidden" />
                                    <label htmlFor="profilePicture" className="absolute bottom-1 right-1 md:bottom-2 md:right-2 bg-emerald-600 text-white p-2.5 md:p-3 rounded-full cursor-pointer shadow-lg hover:bg-emerald-500 transition-colors border-2 border-white">
                                        <Upload className="w-4 h-4 md:w-5 md:h-5" />
                                    </label>
                                </div>
                                <p className="text-[12px] font-bold text-gray-400 uppercase tracking-widest">Patient Photo</p>
                            </div>
                        </div>

                        <hr className="border-gray-100 md:hidden w-full" />

                        {/* --- RIGHT COLUMN: Personal Info Form --- */}
                        <div className="flex-1 w-full bg-white md:bg-gray-50/40 md:border md:border-gray-100 md:p-8 md:rounded-[2rem] md:shadow-sm flex flex-col h-full">
                            <div className="space-y-4 md:space-y-5">
                                <h3 className="text-sm md:text-base font-bold text-gray-900 px-1 border-b border-gray-100 pb-2 md:pb-4 mb-2">Personal Details</h3>
                                
                                <div className="relative">
                                    <User className="absolute left-4 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-gray-400" />
                                    <input className={inputClasses} type='text' placeholder='Full Legal Name' {...register('name', { required: 'Name is required' })} />
                                    {errors.name && <p className='text-red-500 text-xs font-medium pl-1 mt-1'>{errors.name.message}</p>}
                                </div>

                                <div className="flex gap-3">
                                    <label className={`flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl border cursor-pointer transition-all ${
                                        watch('gender') === 'male' ? 'bg-emerald-50 border-emerald-400 shadow-sm ring-1 ring-emerald-400' : 'bg-gray-50 border-gray-200 hover:bg-white hover:border-emerald-200'
                                    }`}>
                                        <input type="radio" value="male" {...register("gender", { required: "Select gender" })} className="hidden" />
                                        {watch('gender') === 'male' && <Check size={16} className="text-emerald-600" />}
                                        <span className={`text-sm font-semibold ${watch('gender') === 'male' ? 'text-emerald-700' : 'text-gray-700'}`}>Male</span>
                                    </label>
                                    <label className={`flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl border cursor-pointer transition-all ${
                                        watch('gender') === 'female' ? 'bg-emerald-50 border-emerald-400 shadow-sm ring-1 ring-emerald-400' : 'bg-gray-50 border-gray-200 hover:bg-white hover:border-emerald-200'
                                    }`}>
                                        <input type="radio" value="female" {...register("gender", { required: "Select gender" })} className="hidden" />
                                        {watch('gender') === 'female' && <Check size={16} className="text-emerald-600" />}
                                        <span className={`text-sm font-semibold ${watch('gender') === 'female' ? 'text-emerald-700' : 'text-gray-700'}`}>Female</span>
                                    </label>
                                </div>
                                {errors.gender && <p className='text-red-500 text-xs font-medium pl-1'>{errors.gender.message}</p>}

                                <div className="relative">
                                    <CalendarIcon className="absolute left-4 top-1/2 -translate-y-1/2 z-10 w-[18px] h-[18px] text-gray-400 pointer-events-none" />
                                    <input className={`${inputClasses} custom-date-input`} type='date' max={new Date().toISOString().split('T')[0]} {...register('dob', { required: 'Date of birth is required' })} />
                                    {errors.dob && <p className='text-red-500 text-xs font-medium pl-1 mt-1'>{errors.dob.message}</p>}
                                </div>

                                <div className="relative opacity-60 md:opacity-100">
                                    <div className="absolute left-4 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-gray-400 flex items-center justify-center font-bold">@</div>
                                    <input readOnly className={`${inputClasses} cursor-not-allowed md:bg-gray-100`} type='email' {...register('email')} />
                                </div>

                                <div className="relative">
                                    <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-gray-400" />
                                    <input className={inputClasses} type='tel' placeholder='Mobile Number' {...register('phone', { required: 'Phone required', pattern: { value: /^[6-9]\d{9}$/, message: 'Invalid Indian phone' }})} />
                                    {errors.phone && <p className='text-red-500 text-xs font-medium pl-1 mt-1'>{errors.phone.message}</p>}
                                </div>

                                <div className="relative">
                                    <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-gray-400" />
                                    <input className={inputClasses} type='text' placeholder='Complete Address' {...register('localaddress', { required: 'Address required' })} />
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <input className={`${inputClasses} pl-4`} type='text' placeholder='City' {...register('city', { required: true })} />
                                    <input className={`${inputClasses} pl-4`} type='text' placeholder='State' {...register('state', { required: true })} />
                                </div>

                                <div className="relative">
                                    <Activity className="absolute left-4 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-gray-400" />
                                    <input className={inputClasses} type='text' placeholder='Allergies (comma separated)' {...register('allergy')} />
                                </div>
                            </div>
                            
                            <style jsx>{`
                                .custom-date-input::-webkit-calendar-picker-indicator {
                                    background: transparent;
                                    bottom: 0;
                                    color: transparent;
                                    cursor: pointer;
                                    height: auto;
                                    left: 0;
                                    position: absolute;
                                    right: 0;
                                    top: 0;
                                    width: auto;
                                }
                            `}</style>

                            {/* Submit - Sticky on Mobile, Static at bottom of Right Column on Desktop */}
                            <div className="pt-8 pb-4 bottom-0 sticky md:static md:mt-auto md:pb-0 z-10 bg-gradient-to-t from-white via-white md:bg-none to-transparent">
                                <button 
                                    className="w-full h-14 md:h-16 rounded-xl md:rounded-2xl shadow-lg shadow-emerald-600/20 bg-emerald-600 text-white font-bold text-base md:text-lg hover:bg-emerald-500 hover:shadow-xl transition-all active:scale-[0.98] disabled:opacity-70 disabled:active:scale-100 flex items-center justify-center gap-2" 
                                    type='submit' 
                                    disabled={uploading}
                                >
                                    {uploading ? (
                                        <>
                                            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                            <span>Updating...</span>
                                        </>
                                    ) : (
                                        'Save Changes'
                                    )}
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
            </main>
        </div>
    );
};

export default EditCustomer;
