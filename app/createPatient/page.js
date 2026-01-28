'use client';
import { React, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useForm } from "react-hook-form";
import { useSession, signIn } from "next-auth/react";
import { ChevronLeft, ChevronRight, Check, Upload, AlertCircle, LogIn, ShieldAlert } from 'lucide-react';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useRouter } from 'next/navigation';
import { useHospCode } from '@/app/lib/hooks/useHospCode';

function CreatePatient() {
    const { register, handleSubmit, reset, setValue, formState: { errors } } = useForm();
    const { data: session, status } = useSession();
    const { hospCode, isLoading: hospCodeLoading } = useHospCode();
    const router = useRouter();

    // This single useEffect now handles session changes, form resets, AND token generation
    useEffect(() => {
        // When the user is authenticated (both on refresh and after login)
        if (status === "authenticated") {
            // First, reset the form to clear any old data
            reset(); 
            setImagePreview('');
            setSelectedFile(null);
            setSelectedDoctor(null);

            // THEN, generate and set a new token right after the reset
            generateAndSetToken();
        }
    }, [status, session, reset, setValue]); // It now runs when the session status changes

    // Check hospital selection
    useEffect(() => {
        if (status === 'loading' || hospCodeLoading) return;
        if (!hospCode && status === 'authenticated') {
            router.push('/hospitals');
        }
    }, [hospCode, hospCodeLoading, status, router]);

    const [imagePreview, setImagePreview] = useState('');
    const [selectedFile, setSelectedFile] = useState(null);
    const [submitLoading, setSubmitLoading] = useState(false);
    const [doctors, setDoctors] = useState([]);
    const [selectedDoctor, setSelectedDoctor] = useState(null);
    const [isDataLoading, setIsDataLoading] = useState(true);
    const [error, setError] = useState(null);
    const carouselRef = useRef(null);

    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            // Validate file size (5MB limit)
            if (file.size > 5 * 1024 * 1024) {
                toast.error('Image size must be less than 5MB');
                return;
            }
            
            // Validate file type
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
            toast.success('Profile picture selected successfully!');
        }
    };

    const deleteFromCloudinary = async (publicId) => {
        if (!publicId) return;
        try {
            const response = await fetch('/api/cloudinary-delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ public_id: publicId }),
            });
            
            if (response.ok) {
                console.log("Rolled back image upload successfully.");
            } else {
                throw new Error('Failed to delete image from Cloudinary');
            }
        } catch (error) {
            console.error("Error calling Cloudinary delete API:", error);
            toast.warn("Could not clean up uploaded image. Please contact support if needed.");
        }
    };

    // --- Token Generation Snippet Start ---

    // Reusable function to generate a new 4-digit token and set it in the form
    const generateAndSetToken = () => {
        const randomFourDigitNumber = Math.floor(1000 + Math.random() * 9000);
        const newToken = `Token-${randomFourDigitNumber}`;
        setValue('email', newToken);
    };

    const uploadToCloudinary = async (file) => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('upload_preset', 'doctor_profiles');

        try {
            const response = await fetch(
                `https://api.cloudinary.com/v1_1/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/image/upload`,
                {
                    method: 'POST',
                    body: formData,
                }
            );

            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error?.message || 'Failed to upload image to cloud storage');
            }
            
            toast.success('Profile picture uploaded successfully!');
            return { secure_url: data.secure_url, public_id: data.public_id };
        } catch (error) {
            toast.error('Failed to upload profile picture: ' + error.message);
            throw error;
        }
    };

    const addCustomerDetail = async (data) => {
        // Validation check for doctor selection remains
        if (!selectedDoctor) {
            toast.error('Please select a doctor before submitting');
            return;
        }

        setSubmitLoading(true);
        let newProfilePic = null;

        try {
            // Only upload a profile picture if one has been selected by the user
            if (selectedFile) {
                const uploadingToast = toast.loading('Uploading profile picture...');
                newProfilePic = await uploadToCloudinary(selectedFile);
                toast.dismiss(uploadingToast);
            }

            const finalFormData = {
                ...data,
                // Use the uploaded picture URL, or null if no picture was selected
                profilePicture: newProfilePic ? newProfilePic.secure_url : null,
                patientDR: selectedDoctor
            };

            const registeringToast = toast.loading('Registering patient...');

            const res = await fetch(`/api/customers/${hospCode}`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(finalFormData)
            });

            toast.dismiss(registeringToast);
            
            const result = await res.json();

            if (!res.ok) {
                // Check for a duplicate token/email error from the database
                if (result.error && result.error.includes('email')) {
                    // Inform the user and generate a new token automatically
                    toast.warn('That Token was already in use. A new one has been generated. Please try submitting again.');
                    generateAndSetToken(); // Generate a new token

                    if (newProfilePic) {
                        await deleteFromCloudinary(newProfilePic.public_id);
                    }
                    setSubmitLoading(false);
                    return;
                }

                if (result.error && result.error.includes('already exists')) {
                    throw new Error('This patient is already registered with this hospital');
                }
                if (result.error && result.error.includes('phone')) {
                    throw new Error('Phone number is already registered');
                }
                throw new Error(result.error || result.message || 'Failed to register patient');
            }

            toast.success(result.message || 'Patient registration completed successfully!', {
                position: "top-right", autoClose: 5000, hideProgressBar: false,
                closeOnClick: true, pauseOnHover: true, draggable: true,
            });

            // Redirect based on role
            if (session.user.role === 'admin') {
                router.push("/appointments");
            }
            if (session.user.role === 'receptionist') {
                router.push(`/receptionist/${hospCode}`);
            }

            reset();
            setImagePreview('');
            setSelectedFile(null);
            setSelectedDoctor(null);
            generateAndSetToken(); // Generate a new token for the next patient

        } catch (error) {
            console.error('Registration error:', error);
            
            toast.error(`Registration failed: ${error.message}`, {
                position: "top-right", autoClose: 7000, hideProgressBar: false,
                closeOnClick: true, pauseOnHover: true, draggable: true,
            });
            
            if (newProfilePic) {
                await deleteFromCloudinary(newProfilePic.public_id);
            }
        } finally {
            setSubmitLoading(false);
        }
    };

    useEffect(() => {
        const fetchDoctors = async () => {
            if (!hospCode) return; // Don't fetch if no hospCode
            
            try {
                setIsDataLoading(true);
                const response = await fetch(`/api/get-doctors/${hospCode}`, { method: "GET" });
                
                if (!response.ok) {
                    throw new Error('doctors are not added');
                }
                
                const data = await response.json();
                setDoctors(Array.isArray(data) ? data : []);
                
                if (Array.isArray(data) && data.length > 0) {
                    toast.success(`${data.length} doctor${data.length > 1 ? 's' : ''} available for selection`);
                }
            } catch (err) {
                console.error('Error fetching doctors:', err);
                setError(err.message);
                setDoctors([]);
                toast.error('Failed to load doctors. Please refresh the page and try again.');
            } finally {
                setIsDataLoading(false);
            }
        };
        fetchDoctors();
    }, [hospCode]);

    const handleSelectDoctor = (doctor_email) => {
        setSelectedDoctor(doctor_email);
        const selectedDoc = doctors.find(doc => doc.email === doctor_email);
        if (selectedDoc) {
            toast.success(`Dr. ${selectedDoc.name} selected successfully!`);
        }
    };

    const scrollCarousel = (direction) => {
        if (carouselRef.current) {
            const scrollAmount = direction === 'left' ? -250 : 250;
            carouselRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
        }
    };
    
    if (status === 'loading' || isDataLoading || hospCodeLoading) {
        return (
            <div className="flex justify-center items-center min-h-screen bg-white">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#019863] mx-auto mb-4"></div>
                    <p className="text-[#1C160C] font-medium">Loading form...</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex justify-center items-center min-h-screen bg-white">
                <div className="text-center p-8 max-w-md">
                    <AlertCircle size={48} className="text-red-500 mx-auto mb-4" />
                    <h2 className="text-xl font-bold text-red-600 mb-2">Hospital not yet active contact doctor</h2>
                    <p className="text-gray-600 mb-4">{error}</p>
                    <button 
                        onClick={() => window.location.reload()} 
                        className="px-6 py-2 bg-[#019863] text-white rounded-lg hover:bg-[#017a4f] transition-colors"
                    >
                        Retry
                    </button>
                </div>
                <ToastContainer />
            </div>
        );
    }

    return (
        <div className="relative flex size-full min-h-screen flex-col bg-[#FFFFFF] group/design-root overflow-x-hidden">
            <ToastContainer
                position="top-right" autoClose={5000} hideProgressBar={false}
                newestOnTop={false} closeOnClick rtl={false}
                pauseOnFocusLoss draggable pauseOnHover theme="light"
                style={{ zIndex: 9999 }}
            />
            
            <main className="px-4 sm:px-20 flex flex-1 justify-center py-5">
                <div className="layout-content-container flex flex-col w-full max-w-[960px] flex-1">
                    <div className="flex flex-wrap justify-between gap-3 p-2 sm:p-4">
                        <p className="text-[#1C160C] text-2xl sm:text-4xl font-black leading-tight tracking-[-0.033em] w-full">
                            Create New Patient
                        </p>
                    </div>

                    {status !== 'authenticated' ? (
                        <div className="flex flex-col items-center justify-center text-center p-10 border-2 border-dashed border-gray-300 rounded-xl mt-6 bg-gray-50">
                            <LogIn size={48} className="text-gray-400 mb-4" />
                            <h2 className="text-xl font-bold text-gray-700 mb-2">Please Sign In to Continue</h2>
                            <p className="text-gray-500 mb-6 max-w-md">You need to be logged in to create a new patient.</p>
                            <button
                                onClick={() => {
                                    toast.loading('Redirecting to sign in...');
                                    signIn('google');
                                }}
                                className="px-6 py-3 rounded-full bg-[#019863] text-white font-bold hover:bg-[#017a4f] transition-colors"
                            >
                                Sign In
                            </button>
                        </div>
                    ) : (session.user.role !== 'admin' && session.user.role !== 'doctor' && session.user.role !== 'receptionist') ? (
                         <div className="flex flex-col items-center justify-center text-center p-10 border-2 border-dashed border-red-300 rounded-xl mt-6 bg-red-50">
                            <ShieldAlert size={48} className="text-red-400 mb-4" />
                            <h2 className="text-xl font-bold text-red-700 mb-2">Access Denied</h2>
                            <p className="text-red-600 max-w-md">You do not have the required permissions to create a new patient.</p>
                        </div>
                    ) : !doctors || doctors.length === 0 ? (
                        <div className="flex flex-col items-center justify-center text-center p-10 border-2 border-dashed border-gray-300 rounded-xl mt-6 bg-gray-50">
                            <AlertCircle size={48} className="text-gray-400 mb-4" />
                            <h2 className="text-xl font-bold text-gray-700 mb-2">Hospital Not Active</h2>
                            <p className="text-gray-500 max-w-md">This hospital has not added any doctors yet. Please check back later.</p>
                        </div>
                    ) : (
                        <form className='flex flex-col items-center w-full space-y-4 sm:space-y-6' onSubmit={handleSubmit(addCustomerDetail)}>
                            {/* Profile Picture Upload */}
                            <div className="flex flex-col items-center">
                                <div className="relative w-32 h-32 mb-4">
                                    <div className="w-full h-full rounded-full bg-[#F4EFE6] flex items-center justify-center border-2 border-[#019863] overflow-hidden">
                                        {imagePreview ? (
                                            <Image src={imagePreview} alt="Profile Preview" layout="fill" className="object-cover" />
                                        ) : (
                                            <Upload size={32} className="text-[#019863]" />
                                        )}
                                    </div>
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
                                    className="cursor-pointer px-4 py-2 rounded-full bg-[#019863] text-white font-semibold hover:bg-[#017a4f] transition-colors"
                                >
                                    {imagePreview ? 'Change Photo' : 'Select Photo (Optional)'}
                                </label>
                                <p className="text-xs text-gray-500 mt-2">Max size: 5MB • Formats: JPG, PNG, GIF</p>
                            </div>

                            {/* Form Fields */}
                            <input 
                                className="form-input flex w-full min-w-0 flex-1 rounded-xl text-[#1C160C] border border-[#E9DFCE] bg-[#FFFFFF] focus:border-[#019863] h-14 p-4" 
                                type='text' 
                                placeholder='Enter patient full name'
                                {...register('name', { 
                                    required: 'Full name is required', 
                                    minLength: { value: 3, message: 'Name must be at least 3 characters long' },
                                    pattern: { value: /^[a-zA-Z\s]+$/, message: 'Name should only contain letters and spaces' }
                                })} 
                            />
                            {errors.name && <div className='text-red-500 text-sm w-full font-medium'>{errors.name.message}</div>}

                            <div className="form-input flex w-full items-center rounded-xl border border-[#E9DFCE] bg-[#FFFFFF] h-14 p-4">
                                <label className='text-[#1C160C] flex items-center cursor-pointer'>
                                    Male
                                    <input type="radio" value="male" {...register("gender", { required: "Please select your gender" })} className="ml-2 accent-[#019863]" />
                                </label>
                                <label className='text-[#1C160C] flex items-center ml-6 cursor-pointer'>
                                    Female
                                    <input type="radio" value="female" {...register("gender", { required: "Please select your gender" })} className="ml-2 accent-[#019863]" />
                                </label>
                            </div>
                            {errors.gender && <p className='text-red-500 text-sm w-full font-medium'>{errors.gender.message}</p>}

                            <div className="w-full">
                                <label className='font-medium text-[#1C160C] text-sm mb-1 block'>Date of Birth</label>
                                <input 
                                    className="form-input flex w-full rounded-xl text-[#1C160C] border border-[#E9DFCE] bg-[#FFFFFF] focus:border-[#019863] h-14 p-4" 
                                    type='date'
                                    max={new Date().toISOString().split('T')[0]} // Prevent future dates
                                    {...register('dob', { 
                                        required: 'Date of birth is required',
                                        validate: {
                                            notFuture: value => {
                                                const today = new Date();
                                                const inputDate = new Date(value);
                                                return inputDate <= today || 'Date of birth cannot be in the future';
                                            },
                                            minimumAge: value => {
                                                const today = new Date();
                                                const inputDate = new Date(value);
                                                const age = today.getFullYear() - inputDate.getFullYear();
                                                return age >= 0 || 'Please enter a valid date of birth';
                                            }
                                        }
                                    })} 
                                />
                                {errors.dob && <div className='text-red-500 text-sm w-full font-medium'>{errors.dob.message}</div>}
                            </div>
                            <div className='w-full -mt-3 sm:-mt-5'>
                            </div>

                            <input 
                                className="form-input flex w-full min-w-0 flex-1 rounded-xl text-[#1C160C] border border-[#E9DFCE] bg-[#FFFFFF] focus:border-[#019863] h-14 p-4" 
                                placeholder="Email (NoEmail? :- use ex1@gmail.com) or Token generated automatically"
                                {...register('email')} 
                            />
                            {errors.email && <div className='text-red-500 text-sm w-full font-medium'>{errors.email.message}</div>}

                            <input 
                                className="form-input flex w-full rounded-xl text-[#1C160C] border border-[#E9DFCE] bg-[#FFFFFF] focus:border-[#019863] h-14 p-4" 
                                type='tel' 
                                placeholder='Enter 10-digit phone number'
                                {...register('phone', { 
                                    required: 'Phone number is required', 
                                    pattern: { 
                                        value: /^[6-9]\d{9}$/, 
                                        message: 'Please enter a valid 10-digit Indian phone number' 
                                    }
                                })} 
                            />
                            {errors.phone && <div className='text-red-500 text-sm w-full font-medium'>{errors.phone.message}</div>}

                            <input 
                                className="form-input flex w-full rounded-xl text-[#1C160C] border border-[#E9DFCE] bg-[#FFFFFF] focus:border-[#019863] h-14 p-4" 
                                type='text' 
                                placeholder='Local Address like:- street , road no'
                                {...register('localaddress', { 
                                    required: 'Address is required',
                                    minLength: { value: 10, message: 'Please provide a complete address' }
                                })} 
                            />
                            {errors.localaddress && <div className='text-red-500 text-sm w-full font-medium'>{errors.localaddress.message}</div>}

                            <div className="grid md:grid-cols-2 gap-4 w-full">
                                <div>
                                    <input 
                                        className="form-input flex w-full rounded-xl text-[#1C160C] border border-[#E9DFCE] bg-[#FFFFFF] focus:border-[#019863] h-14 p-4" 
                                        type='text' 
                                        placeholder='Enter city'
                                        {...register('city', { 
                                            required: 'City is required',
                                            pattern: { value: /^[a-zA-Z\s]+$/, message: 'City name should only contain letters' }
                                        })} 
                                    />
                                    {errors.city && <div className='text-red-500 text-sm w-full font-medium mt-1'>{errors.city.message}</div>}
                                </div>
                                <div>
                                    <input 
                                        className="form-input flex w-full rounded-xl text-[#1C160C] border border-[#E9DFCE] bg-[#FFFFFF] focus:border-[#019863] h-14 p-4" 
                                        type='text' 
                                        placeholder='Enter state'
                                        {...register('state', { 
                                            required: 'State is required',
                                            pattern: { value: /^[a-zA-Z\s]+$/, message: 'State name should only contain letters' }
                                        })} 
                                    />
                                    {errors.state && <div className='text-red-500 text-sm w-full font-medium mt-1'>{errors.state.message}</div>}
                                </div>
                            </div>

                            <input 
                                className="form-input flex w-full rounded-xl text-[#1C160C] border border-[#E9DFCE] bg-[#FFFFFF] focus:border-[#019863] h-14 p-4" 
                                type='text' 
                                placeholder='Allergies (if any) - separate multiple with commas'
                                {...register('allergy')} 
                            />

                            {/* Doctor Selection Carousel */}
                            <div className="relative w-full max-w-3xl mx-auto pt-6">
                                <h2 className="text-xl font-bold mb-4 text-[#1C160C]">Select Doctor</h2>
                                <button 
                                    onClick={() => scrollCarousel('left')} 
                                    className="hidden sm:block absolute top-1/2 left-0 z-10 -translate-y-1/2 -translate-x-8 bg-white rounded-full p-2 shadow-md hover:bg-gray-100" 
                                    type="button"
                                >
                                    <ChevronLeft className="w-6 h-6 text-[#019863]" />
                                </button>
                                <button 
                                    onClick={() => scrollCarousel('right')} 
                                    className="hidden sm:block absolute top-1/2 right-0 z-10 -translate-y-1/2 translate-x-8 bg-white rounded-full p-2 shadow-md hover:bg-gray-100" 
                                    type="button"
                                >
                                    <ChevronRight className="w-6 h-6 text-[#019863]" />
                                </button>
                                <div ref={carouselRef} className="flex overflow-x-auto pb-4 pt-2 hide-scrollbar scroll-smooth snap-x snap-mandatory">
                                    {doctors.map((doctor) => (
                                        <div 
                                            key={doctor._id} 
                                            className="flex-shrink-0 w-56 mx-2 snap-start" 
                                            onClick={(e) => { 
                                                e.preventDefault(); 
                                                handleSelectDoctor(doctor.email); 
                                            }}
                                        >
                                            <div className={`border rounded-lg p-4 cursor-pointer transition-all h-full ${selectedDoctor === doctor.email ? 'border-2 border-[#019863] bg-[#f0f9f6] shadow-md' : 'border-[#E9DFCE] hover:border-gray-400 bg-white hover:shadow-sm'}`}>
                                                <div className="flex items-center justify-between mb-2">
                                                    <div className="relative w-12 h-12 rounded-full overflow-hidden bg-[#f0f9f6] border">
                                                        <Image src={doctor.profilePicture} alt={doctor.name} layout="fill" className="object-cover" />
                                                    </div>
                                                    <div className={`w-6 h-6 rounded-full border flex items-center justify-center bg-white ${selectedDoctor === doctor.email ? 'border-[#019863]' : 'border-gray-300'}`}>
                                                        {selectedDoctor === doctor.email && <Check className="w-4 h-4 text-[#019863]" />}
                                                    </div>
                                                </div>
                                                <h3 className="font-semibold text-base text-[#1C160C] truncate">{doctor.name}</h3>
                                                <p className="text-sm text-gray-500">{doctor.specialization}</p>
                                                <p className="text-xs text-gray-400 mt-1">Click to select</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                {selectedDoctor && (
                                    <div className="mt-4 p-3 bg-green-50 rounded-lg border border-green-200 text-center">
                                        <p className="font-medium text-green-800">
                                            ✓ Selected: Dr. {doctors.find(doc => doc.email === selectedDoctor)?.name}
                                        </p>
                                    </div>
                                )}
                            </div>
                            <style jsx>{`.hide-scrollbar::-webkit-scrollbar { display: none; }`}</style>
                            
                            <div className="w-full flex justify-center pt-6">
                                <button 
                                    className="w-full max-w-xs cursor-pointer items-center justify-center flex rounded-full h-12 px-5 bg-[#019863] text-white font-bold hover:bg-[#017a4f] transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed" 
                                    role="button" 
                                    type='submit' 
                                    disabled={submitLoading}
                                >
                                    {submitLoading ? (
                                        <div className="flex items-center gap-2">
                                            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                                            <span>Registering...</span>
                                        </div>
                                    ) : (
                                        'Submit Registration'
                                    )}
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </main>
        </div>
    );
}

export default CreatePatient;
