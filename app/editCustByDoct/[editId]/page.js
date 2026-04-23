'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useForm } from "react-hook-form";
import { 
    Upload, 
    User, 
    Phone, 
    MapPin, 
    Calendar as CalendarIcon, 
    Activity, 
    Check, 
    AlertCircle,
    ChevronLeft,
    ShieldAlert
} from 'lucide-react';
import { useSession } from 'next-auth/react';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import Loader from '@/components/Loader';

const EditCustomer = ({ params }) => {
    const { data: session, status } = useSession();
    const { hospCode, isLoading: hospCodeLoading } = useHospCode();
    const router = useRouter();
    const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm();

    const [editId, setEditId] = useState('');
    const [imagePreview, setImagePreview] = useState('');
    const [originalProfilePicture, setOriginalProfilePicture] = useState('');
    const [selectedFile, setSelectedFile] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (params?.editId) {
            setEditId(decodeURIComponent(params.editId));
        }
    }, [params]);

    // Check authentication and authorization
    useEffect(() => {
        if (status === 'loading') return;
        if (!session || (session.user?.role !== 'admin' && session.user?.role !== 'doctor' && session.user?.role !== 'receptionist')) {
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
                if (editId || hospCode) setLoading(false);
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
            if (file.size > 5 * 1024 * 1024) {
                toast.error('Image size must be less than 5MB');
                return;
            }
            if (!file.type.startsWith('image/')) {
                toast.error('Please select a valid image file');
                return;
            }
            setSelectedFile(file);
            const reader = new FileReader();
            reader.onloadend = () => {
                setImagePreview(reader.result);
            };
            reader.readAsDataURL(file);
        }
    };

    const getPublicIdFromUrl = (url) => {
        if (!url) return null;
        try {
            const regex = /upload\/(?:v\d+\/)?([^\.]+)/;
            const match = url.match(regex);
            return match ? match[1] : null;
        } catch (error) {
            return null;
        }
    };

    const deleteFromCloudinary = async (publicId) => {
        if (!publicId) return;
        try {
            await fetch('/api/cloudinary-delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ public_id: publicId }),
            });
        } catch (error) {}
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
        if (!response.ok) throw new Error(data.error.message || 'Failed upload');
        return { secure_url: data.secure_url, public_id: data.public_id };
    };

    const UpdateCustomer = async (data) => {
        let newProfilePic = null;
        setUploading(true);

        try {
            let profilePictureUrl = originalProfilePicture;

            if (selectedFile) {
                const uploadingToast = toast.loading('Uploading new photo...');
                newProfilePic = await uploadToCloudinary(selectedFile);
                profilePictureUrl = newProfilePic.secure_url;
                toast.dismiss(uploadingToast);
            }

            const updatingToast = toast.loading('Updating record...');
            const res = await fetch(`/api/${hospCode}/${editId}`, {
                method: 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ ...data, profilePicture: profilePictureUrl })
            });

            const details = await res.json();
            toast.dismiss(updatingToast);

            if (!res.ok || details.error) {
                throw new Error(details.error || 'Failed to update customer');
            }

            if (newProfilePic) {
                const oldPublicId = getPublicIdFromUrl(originalProfilePicture);
                await deleteFromCloudinary(oldPublicId);
            }

            toast.success('Record updated successfully!');
            router.push('/owner');

        } catch (error) {
            toast.error(error.message);
            if (newProfilePic) await deleteFromCloudinary(newProfilePic.public_id);
        } finally {
            setUploading(false);
        }
    };

    if (status === 'loading' || loading || hospCodeLoading) {
        return <Loader variant="fullpage" message="Loading Patient Details…" submessage="Preparing secure edit environment." />;
    }

    if (!hospCode) return null;

    const inputClasses = "w-full pl-11 pr-4 py-3.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:bg-white focus:border-emerald-400 transition-all placeholder-gray-400";

    return (
        <div className="min-h-screen bg-white font-sans pb-24">
            <ToastContainer position="top-center" autoClose={3000} hideProgressBar theme="colored" style={{ zIndex: 9999, top: '20px' }} />
            
            {/* ── Page header ── */}
            <div className="bg-emerald-50/40 border-b border-emerald-100 pb-6 pt-8 md:pt-12 px-4 sticky top-0 z-20 backdrop-blur-md">
                <div className="max-w-4xl mx-auto flex items-center justify-between">
                    <div>
                        <p className="inline-block border border-emerald-200 bg-white/60 text-emerald-600 font-semibold text-[10px] px-2.5 py-0.5 rounded-full tracking-widest uppercase mb-1.5 md:mb-3">
                            Patient Management
                        </p>
                        <h1 className="text-2xl md:text-4xl font-extrabold text-gray-900 leading-tight tracking-tight">
                            Edit Patient Profile
                        </h1>
                    </div>
                </div>
            </div>

            <main className="px-4 pt-6 md:pt-10 flex justify-center pb-12">
                <div className="w-full max-w-4xl">
                    <form className="flex flex-col md:flex-row gap-8 lg:gap-12 items-start" onSubmit={handleSubmit(UpdateCustomer)}>
                        
                        {/* LEFT COLUMN: Profile Picture */}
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
                                <p className="text-[12px] font-bold text-gray-400 uppercase tracking-widest text-center">Patient Photo (Optional)</p>
                            </div>
                            
                            <div className="hidden md:block p-6 bg-emerald-50/50 rounded-3xl border border-emerald-100">
                                <h4 className="text-xs font-bold text-emerald-700 uppercase mb-2 flex items-center gap-2">
                                    <ShieldAlert size={14} /> Editing Note
                                </h4>
                                <p className="text-[11px] text-emerald-600 leading-relaxed font-medium">
                                    Updating patient information will reflect across all modules. Ensure all legal details are accurate before saving.
                                </p>
                            </div>
                        </div>

                        <hr className="border-gray-100 md:hidden w-full" />

                        {/* RIGHT COLUMN: Personal Info Form */}
                        <div className="flex-1 w-full bg-white md:bg-gray-50/40 md:border md:border-gray-100 md:p-8 md:rounded-[2rem] md:shadow-sm flex flex-col h-full">
                            <div className="space-y-4 md:space-y-5">
                                <h3 className="text-sm md:text-base font-bold text-gray-900 px-1 border-b border-gray-100 pb-2 md:pb-4 mb-2">Personal Details</h3>
                                
                                <div className="relative">
                                    <User className="absolute left-4 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-gray-400" />
                                    <input className={inputClasses} type='text' placeholder='Patient Full Name' {...register('name', { required: 'Name is required' })} />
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

                                <div className="relative">
                                    <CalendarIcon className="absolute left-4 top-1/2 -translate-y-1/2 z-10 w-[18px] h-[18px] text-gray-400 pointer-events-none" />
                                    <input className={`${inputClasses} custom-date-input`} type='date' max={new Date().toISOString().split('T')[0]} {...register('dob', { required: 'Date of birth is required' })} />
                                    {errors.dob && <p className='text-red-500 text-xs font-medium pl-1 mt-1'>{errors.dob.message}</p>}
                                </div>

                                <div className="relative opacity-60">
                                    <div className="absolute left-4 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-gray-400 flex items-center justify-center font-bold text-xs">ID</div>
                                    <input className={`${inputClasses} bg-gray-100 cursor-not-allowed`} type='text' disabled {...register('email')} />
                                </div>

                                <div className="relative">
                                    <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-gray-400" />
                                    <input className={inputClasses} type='tel' placeholder='Mobile Number' {...register('phone', { required: 'Phone required', pattern: { value: /^[6-9]\d{9}$/, message: 'Invalid Indian phone' }})} />
                                    {errors.phone && <p className='text-red-500 text-xs font-medium pl-1 mt-1'>{errors.phone.message}</p>}
                                </div>

                                <div className="relative">
                                    <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-gray-400" />
                                    <textarea className={`${inputClasses} h-24 resize-none py-3`} placeholder='Complete Address' {...register('localaddress', { required: 'Address required' })} />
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
                                .scrollbar-none::-webkit-scrollbar { display: none; }
                            `}</style>

                            <div className="pt-8 pb-4 bottom-0 sticky md:static md:mt-auto md:pb-0 z-10 bg-gradient-to-t from-white via-white md:bg-none to-transparent">
                                <button 
                                    className="w-full h-14 md:h-16 rounded-xl md:rounded-2xl shadow-lg shadow-emerald-600/20 bg-emerald-600 text-white font-bold text-base md:text-lg hover:bg-emerald-500 hover:shadow-xl transition-all active:scale-[0.98] disabled:opacity-70 flex items-center justify-center gap-2" 
                                    type='submit' 
                                    disabled={uploading}
                                >
                                    {uploading ? (
                                        <>
                                            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                            <span>Saving Changes...</span>
                                        </>
                                    ) : (
                                        'Save Changes'
                                    )}
                                </button>
                                <button 
                                    type="button"
                                    onClick={() => router.back()}
                                    className="w-full mt-3 h-12 md:h-14 rounded-xl border border-gray-200 text-gray-500 font-bold text-sm hover:bg-gray-50 transition-all flex items-center justify-center gap-2"
                                >
                                    Cancel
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
