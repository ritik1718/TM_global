'use client';

import { React, useEffect, useRef, useState, useCallback, Suspense } from 'react';
import Image from 'next/image';
import { useForm } from "react-hook-form";
import { useSession, signIn } from "next-auth/react";
import { 
    Check, 
    Upload, 
    AlertCircle, 
    LogIn, 
    Calendar as CalendarIcon, 
    MapPin, 
    Phone, 
    User, 
    Activity,
} from 'lucide-react';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useRouter, useSearchParams } from 'next/navigation';
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import Loader from '@/components/Loader';
import { cachedFetch } from '@/app/lib/apiCache';

function CreatePatientForm() {
    const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm();
    const { data: session, status } = useSession();
    const { hospCode: hookHospCode, isLoading: hospCodeLoading, updateHospCode } = useHospCode();
    const router = useRouter();
    const searchParams = useSearchParams();

    // Support ?hc=HOSPCODE from QR code scanning flow
    const qrHospCode = searchParams ? searchParams.get('hc') : null;

    // Use hook hospCode first, fall back to QR param
    const hospCode = hookHospCode || qrHospCode;

    const [imagePreview, setImagePreview] = useState('');
    const [selectedFile, setSelectedFile] = useState(null);
    const [submitLoading, setSubmitLoading] = useState(false);
    const [doctors, setDoctors] = useState([]);
    const [selectedDoctor, setSelectedDoctor] = useState(null);
    const [isDataLoading, setIsDataLoading] = useState(true);
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [pendingPaymentData, setPendingPaymentData] = useState(null);
    const carouselRef = useRef(null);
    const [error, setError] = useState(null);

    // Staff roles use token; guest/patient use their own session email
    const staffRoles = ['admin', 'doctor', 'receptionist', 'technician'];
    const isStaffRole = staffRoles.includes(session?.user?.role);

    // --- Core Logic: Token Generation (staff only) ---
    const generateAndSetToken = useCallback(() => {
        const randomFourDigitNumber = Math.floor(1000 + Math.random() * 9000);
        const newToken = `Token-${randomFourDigitNumber}`;
        setValue('email', newToken);
    }, [setValue]);

    // Handle session and seed email field
    useEffect(() => {
        if (status === "authenticated") {
            reset(); 
            setImagePreview('');
            setSelectedFile(null);
            setSelectedDoctor(null);
            if (isStaffRole) {
                generateAndSetToken();
            } else {
                // Guest / patient — lock to their Google account email
                setValue('email', session.user.email);
                
                // Check if patient exists to autofill or redirect
                const checkPatient = async () => {
                    try {
                        const res = await fetch(`/api/Patient/get-AcDetails?email=${encodeURIComponent(session.user.email)}`);
                        const data = await res.json();
                        if (res.ok) {
                            if (!data.exists) {
                                router.push('/patient-history');
                            } else {
                                const p = data.data;
                                setValue('name', p.name);
                                setValue('phone', p.phone);
                                setValue('gender', p.gender ? p.gender.toLowerCase() : '');
                                setValue('dob', p.dob ? p.dob.split('T')[0] : '');
                                setValue('localaddress', p.localaddress);
                                setValue('city', p.city);
                                setValue('state', p.state);
                                setValue('allergy', p.allergy);
                                if (p.profilePicture) {
                                    setImagePreview(p.profilePicture);
                                }
                            }
                        }
                    } catch (error) {
                        console.error("Error checking patient record", error);
                    }
                };
                checkPatient();
            }
        }
    }, [status, session, reset, generateAndSetToken, isStaffRole, setValue, router]);

    useEffect(() => {
        const fetchDoctors = async () => {
            if (!hospCode) return setIsDataLoading(false);
            try {
                setIsDataLoading(true);
                const data = await cachedFetch(`/api/get-doctors/${hospCode}`);
                setDoctors(Array.isArray(data) ? data : []);
            } catch (err) {
                setError(err.message);
                setDoctors([]);
            } finally {
                setIsDataLoading(false);
            }
        };
        fetchDoctors();
    }, [hospCode]);

    // Setup global hospCode if it's provided via QR code and different from current
    useEffect(() => {
        if (qrHospCode && qrHospCode !== hookHospCode && updateHospCode) {
            const setupGlobalHospCode = async () => {
                try {
                    const result = await cachedFetch(`/api/hospitals/${encodeURIComponent(qrHospCode)}`);
                    if (result.success && result.data) {
                        updateHospCode(qrHospCode, result.data.Hospitalname);
                    } else {
                        updateHospCode(qrHospCode, null);
                    }
                } catch (err) {
                    updateHospCode(qrHospCode, null);
                }
            };
            setupGlobalHospCode();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [qrHospCode, hookHospCode]);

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

    const deleteFromCloudinary = async (publicId) => {
        if (!publicId) return;
        try {
            await fetch('/api/cloudinary-delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ public_id: publicId }),
            });
        } catch (error) {
            console.error("Error rolling back image.", error);
        }
    };

    const uploadToCloudinary = async (file) => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('upload_preset', 'doctor_profiles');
        try {
            const response = await fetch(
                `https://api.cloudinary.com/v1_1/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/image/upload`,
                { method: 'POST', body: formData }
            );
            const data = await response.json();
            if (!response.ok) throw new Error(data.error?.message || 'Failed upload');
            return { secure_url: data.secure_url, public_id: data.public_id };
        } catch (error) {
            throw error;
        }
    };

    const loadRazorpayScript = () => {
        return new Promise((resolve) => {
            const script = document.createElement("script");
            script.src = "https://checkout.razorpay.com/v1/checkout.js";
            script.onload = () => resolve(true);
            script.onerror = () => resolve(false);
            document.body.appendChild(script);
        });
    };

    const addCustomerDetail = async (data) => {
        if (!selectedDoctor) return toast.error('Please select a doctor');
        if (!hospCode) return toast.error('No hospital selected. Please scan the QR again or select a hospital.');

        setSubmitLoading(true);
        let newProfilePic = null;

        try {
            if (selectedFile) {
                const uploadingToast = toast.loading('Uploading photo...');
                newProfilePic = await uploadToCloudinary(selectedFile);
                toast.dismiss(uploadingToast);
            }

            const finalFormData = {
                ...data,
                profilePicture: newProfilePic ? newProfilePic.secure_url : null,
                doctorId: selectedDoctor,
                formFilled: 'offline'   // Always offline for in-person registration
            };

            const isTier5 = !!process.env.NEXT_PUBLIC_TIER5_HOSPCODE;

            // Step 1: Always register the patient first
            const registeringToast = toast.loading(isTier5 ? 'Saving appointment...' : 'Registering patient...');
            const res = await fetch(`/api/customers/${hospCode}`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(finalFormData)
            });

            const result = await res.json();
            toast.dismiss(registeringToast);

            if (!res.ok) {
                if (result.error && result.error.includes('email')) {
                    toast.warn('Token in use. Generating new one...');
                    generateAndSetToken();
                    if (newProfilePic) await deleteFromCloudinary(newProfilePic.public_id);
                    setSubmitLoading(false);
                    return;
                }
                if (result.error?.includes('already exists')) throw new Error('Already registered here');
                if (result.error?.includes('phone')) throw new Error('Phone in use');
                throw new Error(result.error || result.message || 'Failed to register');
            }

            if (isTier5) {
                // Show payment modal instead of opening Razorpay directly
                setPendingPaymentData({ ...data, email: data.email });
                setShowPaymentModal(true);
                setSubmitLoading(false);

            } else {
                // --- STANDARD FLOW (NON-TIER 5) ---
                toast.success(result.message || 'Registration successful!');
                handlePostSubmitRouting();
                setSubmitLoading(false);
            }

        } catch (error) {
            toast.error(error.message);
            if (newProfilePic) await deleteFromCloudinary(newProfilePic.public_id);
            setSubmitLoading(false);
        }
    };

    const handlePaymentSelection = async (paymentType) => {
        setShowPaymentModal(false);
        setSubmitLoading(true);

        const data = pendingPaymentData;

        try {
            const rzRes = await loadRazorpayScript();
            if (!rzRes) throw new Error("Razorpay SDK failed to load. Are you online?");

            const creatingOrderToast = toast.loading('Initializing secure payment...');
            const orderRes = await fetch('/api/create-razorpay-order', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ doctorId: selectedDoctor, paymentType })
            });
            
            const orderData = await orderRes.json();
            toast.dismiss(creatingOrderToast);

            if (!orderRes.ok) throw new Error(orderData.message || 'Failed to initialize payment');

            let paymentSucceeded = false;

            const deleteAppointment = async () => {
                if (paymentSucceeded) return;
                try {
                    await fetch(`/api/cancleAppointment/${hospCode}/${data.email}`, { method: 'POST' });
                } catch (e) {
                    console.error('Failed to cancel abandoned appointment', e);
                }
            };

            const timeoutId = setTimeout(() => {
                if (!paymentSucceeded) {
                    deleteAppointment();
                    toast.error("Payment session expired (5 mins). Appointment canceled.");
                    window.location.reload();
                }
            }, 5 * 60 * 1000);

            const handleBeforeUnload = (e) => {
                if (!paymentSucceeded) {
                    navigator.sendBeacon(`/api/cancleAppointment/${hospCode}/${data.email}`);
                }
            };
            window.addEventListener('beforeunload', handleBeforeUnload);

            const options = {
                key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID, 
                amount: orderData.amount, 
                currency: orderData.currency,
                name: "Time Matters Clinic",
                description: paymentType === 'full' ? "Full Consultation Fee" : "Advance Booking Fee (50%)",
                order_id: orderData.orderId,
                handler: async function (response) {
                    paymentSucceeded = true;
                    clearTimeout(timeoutId);
                    window.removeEventListener('beforeunload', handleBeforeUnload);

                    const updatingToast = toast.loading('Verifying payment...');
                    try {
                        const patchRes = await fetch(`/api/customers/${hospCode}`, {
                            method: 'PATCH',
                            headers: { 'content-type': 'application/json' },
                            body: JSON.stringify({
                                email: data.email,
                                razorpayOrderId: response.razorpay_order_id,
                                razorpayPaymentId: response.razorpay_payment_id,
                                feePaid: orderData.amount / 100,
                                paymentStatus: paymentType === 'full' ? 'fullPaid' : 'halfPaid'
                            })
                        });

                        const patchData = await patchRes.json();

                        if (!patchRes.ok) {
                            toast.error(patchData.message || 'Failed to update payment status.');
                        } else {
                            toast.success('Registration and payment successful!');
                        }

                        toast.dismiss(updatingToast);
                        handlePostSubmitRouting();

                    } catch (patchError) {
                        toast.dismiss(updatingToast);
                        toast.error('Failed to verify payment status.');
                    }
                },
                modal: {
                    ondismiss: function() {
                        if (!paymentSucceeded) {
                            deleteAppointment();
                            clearTimeout(timeoutId);
                            window.removeEventListener('beforeunload', handleBeforeUnload);
                            toast.error('Payment canceled. Your appointment request has been removed.');
                            setSubmitLoading(false);
                            setPendingPaymentData(null);
                        }
                    }
                },
                prefill: {
                    name: data.name,
                    email: data.email,
                    contact: data.phone
                },
                theme: { color: "#019863" }
            };

            const paymentObject = new window.Razorpay(options);
            paymentObject.on('payment.failed', function (response) {
                toast.error(`Payment failed: ${response.error.description}`);
            });
            paymentObject.open();
            setTimeout(() => setSubmitLoading(false), 1000);

        } catch (error) {
            toast.error(error.message);
            setSubmitLoading(false);
        }
    };

    const handlePostSubmitRouting = () => {
        const role = session?.user?.role;
        if (role === 'admin') {
            router.push("/owner");
        } else if (role === 'receptionist') {
            router.push(`/receptionist/${hospCode}`);
        } else {
            reset();
            setImagePreview('');
            setSelectedFile(null);
            setSelectedDoctor(null);
            if (isStaffRole) {
                generateAndSetToken();
            } else {
                setValue('email', session?.user?.email);
            }
        }
    };

    const handleSelectDoctor = (doctorId) => {
        setSelectedDoctor(doctorId);
    };

    // --- Render Logic ---

    if (status === 'loading' || (hospCodeLoading && !qrHospCode)) {
        return <Loader variant="fullpage" message="Loading Form…" submessage="Preparing patient registration details." />;
    }

    if (status === 'unauthenticated') {
        return (
            <div className="min-h-screen bg-gray-50 font-sans flex items-center justify-center px-4">
                <div className="bg-white p-10 rounded-3xl shadow-sm border border-gray-200 text-center max-w-lg w-full">
                    <div className="w-24 h-24 bg-gray-50 shadow-inner border border-gray-100 rounded-full flex items-center justify-center mx-auto mb-6">
                        <svg className="w-12 h-12" viewBox="0 0 24 24">
                            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                        </svg>
                    </div>
                    <h2 className="text-2xl font-extrabold text-gray-900 mb-3">Sign in to Continue</h2>
                    <p className="text-base text-gray-500 mb-8 leading-relaxed px-4 mx-auto">
                        You must sign in with your Google account to verify your identity and register a patient securely.
                    </p>
                    <button
                        onClick={() => {
                            const returnUrl = window.location.pathname + window.location.search;
                            signIn('google', { callbackUrl: returnUrl });
                        }}
                        className="w-full px-8 py-4 rounded-xl bg-white border-2 border-gray-200 text-gray-700 font-bold text-lg flex items-center justify-center gap-3 hover:bg-gray-50 hover:border-gray-300 transition-all active:scale-[0.98] shadow-sm"
                    >
                        <svg className="w-6 h-6" viewBox="0 0 24 24">
                            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                        </svg>
                        Continue with Google
                    </button>
                </div>
            </div>
        );
    }

    if (!hospCode) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 font-sans">
                <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100 text-center max-w-sm w-full">
                    <div className="w-16 h-16 bg-orange-50 rounded-2xl flex items-center justify-center mx-auto mb-5 rotate-3">
                        <AlertCircle className="w-8 h-8 text-orange-500" />
                    </div>
                    <h2 className="text-xl font-bold text-gray-900 mb-2">Select a Hospital First</h2>
                    <p className="text-sm text-gray-500 mb-6 leading-relaxed">
                        Please select a hospital before registering a patient.
                    </p>
                    <button onClick={() => router.push('/hospitals')} className="w-full py-3.5 bg-emerald-600 text-white rounded-xl font-semibold hover:bg-emerald-500 transition-colors active:scale-[0.98] shadow-sm">
                        Find Hospital
                    </button>
                </div>
            </div>
        );
    }

    if (isDataLoading) {
        return <Loader variant="fullpage" message="Loading Doctors…" submessage="Fetching available specialists." />;
    }

    if (error) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 font-sans">
                <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100 text-center max-w-sm w-full">
                    <div className="w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center mx-auto mb-5 -rotate-3">
                        <AlertCircle className="w-8 h-8 text-red-500" />
                    </div>
                    <h2 className="text-xl font-bold text-gray-900 mb-2">Hospital Not Active</h2>
                    <p className="text-sm text-gray-500 mb-6 leading-relaxed">{error}. Please contact support.</p>
                    <button onClick={() => window.location.reload()} className="w-full py-3.5 bg-emerald-600 text-white rounded-xl font-semibold hover:bg-emerald-500 transition-colors active:scale-[0.98] shadow-sm">
                        Retry
                    </button>
                </div>
            </div>
        );
    }

    const inputClasses = "w-full pl-11 pr-4 py-3.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:bg-white focus:border-emerald-400 transition-all placeholder-gray-400";

    return (
        <div className="min-h-screen bg-white font-sans pb-24">
            <ToastContainer position="top-center" autoClose={3000} hideProgressBar theme="colored" style={{ zIndex: 9999, top: '20px' }} />
            
            {/* ── Page header ── */}
            <div className="bg-emerald-50/40 border-b border-emerald-100 pb-6 pt-8 md:pt-12 px-4 sticky top-0 z-20 backdrop-blur-md">
                <div className="max-w-4xl mx-auto flex items-center justify-between">
                    <div>
                        <p className="inline-block border border-emerald-200 bg-white/60 text-emerald-600 font-semibold text-[10px] px-2.5 py-0.5 rounded-full tracking-widest uppercase mb-1.5 md:mb-3">
                            Walk-in Registration
                        </p>
                        <h1 className="text-2xl md:text-4xl font-extrabold text-gray-900 leading-tight tracking-tight">
                            Register Patient
                        </h1>
                    </div>
                    <span className="hidden md:inline-block text-xs bg-amber-50 text-amber-700 border border-amber-200 px-3 py-1.5 rounded-full font-semibold">
                        Offline · In-Person
                    </span>
                </div>
            </div>
            
            <main className="px-4 pt-6 md:pt-10 flex justify-center pb-12">
                <div className="w-full max-w-4xl">
                    {!doctors || doctors.length === 0 ? (
                        <div className="mt-8 text-center p-8 bg-orange-50 border border-orange-100 rounded-3xl">
                            <AlertCircle className="w-10 h-10 text-orange-500 mx-auto mb-3" />
                            <h2 className="text-lg font-bold text-gray-900 mb-1">No Doctors Available</h2>
                            <p className="text-sm text-gray-600">Please add doctors before registering patients.</p>
                        </div>
                    ) : (
                        <form className="flex flex-col md:flex-row gap-8 lg:gap-12 items-start" onSubmit={handleSubmit(addCustomerDetail)}>
                            
                            {/* --- LEFT COLUMN: Upload & Doctor Selection --- */}
                            <div className="w-full md:w-72 lg:w-80 shrink-0 space-y-8 bg-gray-50/50 md:bg-transparent rounded-3xl md:rounded-none p-5 md:p-0 border border-gray-100 md:border-transparent">
                                
                                {/* Profile Picture Upload */}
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
                                    <p className="text-[12px] font-bold text-gray-400 uppercase tracking-widest">Patient Photo (Optional)</p>
                                </div>

                                {/* Doctor Selection */}
                                <div className="space-y-3">
                                    <h3 className="text-sm font-bold text-gray-900 px-1 border-b border-gray-100 pb-2">Assign Doctor</h3>
                                    <div className="flex md:grid md:grid-cols-2 gap-3 overflow-x-auto md:overflow-visible pb-4 md:pb-0 -mx-5 px-5 md:mx-0 md:px-0 scrollbar-none snap-x">
                                        {doctors.map((doctor) => {
                                            const isSelected = selectedDoctor === doctor._id;
                                            return (
                                                <div 
                                                    key={doctor._id}
                                                    onClick={() => handleSelectDoctor(doctor._id)}
                                                    className={`relative shrink-0 w-[140px] md:w-auto snap-start rounded-2xl p-3 border transition-all cursor-pointer ${
                                                        isSelected ? 'bg-emerald-50 border-emerald-400 shadow-sm md:ring-2 md:ring-emerald-400 md:ring-offset-1' : 'bg-white border-gray-100 hover:border-emerald-200 hover:shadow-sm'
                                                    }`}
                                                >
                                                    {isSelected && (
                                                        <div className="absolute top-2 right-2 w-5 h-5 bg-emerald-500 rounded-full flex items-center justify-center shadow-sm z-10">
                                                            <Check className="w-3 h-3 text-white" strokeWidth={3} />
                                                        </div>
                                                    )}
                                                    <div className="relative w-12 h-12 md:w-16 md:h-16 mx-auto mb-2">
                                                        <div className="w-full h-full rounded-full overflow-hidden border-2 border-white shadow-sm bg-gray-50 relative">
                                                            <Image src={doctor.profilePicture} alt={doctor.name} fill className="object-cover" />
                                                        </div>
                                                        {doctor.isActive && (
                                                            <span className="absolute bottom-0 right-0 md:bottom-1 md:right-0 w-3.5 h-3.5 md:w-4 md:h-4 bg-green-500 border-2 border-white rounded-full z-10" title="Active in chamber"></span>
                                                        )}
                                                    </div>
                                                    <div className="text-center">
                                                        <h4 className="text-xs md:text-sm font-bold text-gray-900 truncate mb-0.5">{doctor.name}</h4>
                                                        <p className="text-[9px] md:text-[10px] text-emerald-600 font-semibold uppercase tracking-wider truncate mb-1">{doctor.specialization}</p>
                                                        {doctor.fee && (
                                                            <p className="text-[9px] md:text-[10px] text-gray-500 font-medium mb-1">
                                                                Fee: <span className="font-bold text-gray-700">₹{doctor.fee}</span>
                                                            </p>
                                                        )}
                                                        {doctor.isActive && (
                                                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[8px] font-bold bg-green-50 text-green-700 border border-green-200">
                                                                <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></span>
                                                                Active in Chamber
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            )
                                        })}
                                    </div>
                                </div>
                            </div>

                            <hr className="border-gray-100 md:hidden w-full" />

                            {/* --- RIGHT COLUMN: Form --- */}
                            <div className="flex-1 w-full bg-white md:bg-gray-50/40 md:border md:border-gray-100 md:p-8 md:rounded-[2rem] md:shadow-sm flex flex-col h-full">
                                <div className="space-y-4 md:space-y-5">
                                    <h3 className="text-sm md:text-base font-bold text-gray-900 px-1 border-b border-gray-100 pb-2 md:pb-4 mb-2">Patient Details</h3>
                                    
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
                                    {errors.gender && <p className='text-red-500 text-xs font-medium pl-1'>{errors.gender.message}</p>}

                                    <div className="relative">
                                        <CalendarIcon className="absolute left-4 top-1/2 -translate-y-1/2 z-10 w-[18px] h-[18px] text-gray-400 pointer-events-none" />
                                        <input className={`${inputClasses} custom-date-input`} type='date' max={new Date().toISOString().split('T')[0]} {...register('dob', { required: 'Date of birth is required' })} />
                                        {errors.dob && <p className='text-red-500 text-xs font-medium pl-1 mt-1'>{errors.dob.message}</p>}
                                    </div>

                                    {isStaffRole ? (
                                        // Staff: token system for walk-in patients without email
                                        <div className="relative">
                                            <div className="absolute left-4 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-gray-400 flex items-center justify-center font-bold text-xs">ID</div>
                                            <input className={`${inputClasses} bg-gray-100 font-mono`} type='text' placeholder='Token/Email' {...register('email')} />
                                            <p className="text-[10px] text-gray-400 mt-1 pl-1 italic">Auto-generated token. Replace with patient's actual email if available.</p>
                                        </div>
                                    ) : (
                                        // Guest / patient: locked session email
                                        <div className="relative opacity-60">
                                            <div className="absolute left-4 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-gray-400 flex items-center justify-center font-bold">@</div>
                                            <input
                                                value={session?.user?.email || ''}
                                                readOnly
                                                className={`${inputClasses} cursor-not-allowed bg-gray-100`}
                                                type='email'
                                                {...register('email')}
                                            />
                                        </div>
                                    )}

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
                                        <input className={inputClasses} type='text' placeholder='Describe your issues and allergies' {...register('allergy')} />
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
                                    {/* Payment Summary - Tier 5 only */}
                                    {process.env.NEXT_PUBLIC_TIER5_HOSPCODE && selectedDoctor && (() => {
                                        const doc = doctors.find(d => d._id === selectedDoctor);
                                        if (!doc?.fee) return null;
                                        const halfFee = doc.fee / 2;
                                        return (
                                            <div className="mb-4 p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between">
                                                <div>
                                                    <p className="text-xs font-semibold text-amber-700 uppercase tracking-wider">Advance Payment Required</p>
                                                    <p className="text-[11px] text-amber-600 mt-0.5">50% of ₹{doc.fee} consultation fee</p>
                                                </div>
                                                <p className="text-2xl font-extrabold text-amber-700">₹{halfFee}</p>
                                            </div>
                                        );
                                    })()}
                                    <button 
                                        className="w-full h-14 md:h-16 rounded-xl md:rounded-2xl shadow-lg shadow-emerald-600/20 bg-emerald-600 text-white font-bold text-base md:text-lg hover:bg-emerald-500 hover:shadow-xl transition-all active:scale-[0.98] disabled:opacity-70 flex items-center justify-center gap-2" 
                                        type='submit' 
                                        disabled={submitLoading}
                                    >
                                        {submitLoading ? (
                                            <>
                                                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                                <span>Processing...</span>
                                            </>
                                        ) : process.env.NEXT_PUBLIC_TIER5_HOSPCODE ? (
                                            'Pay & Register Patient'
                                        ) : (
                                            'Register Patient'
                                        )}
                                    </button>
                                </div>
                            </div>
                        </form>
                    )}
                </div>

                {/* PAYMENT MODAL */}
                {showPaymentModal && pendingPaymentData && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
                        <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in fade-in zoom-in duration-200">
                            <div className="flex justify-between items-start mb-4">
                                <h3 className="text-xl font-bold text-gray-900">Choose Payment Option</h3>
                            </div>
                            
                            <div className="space-y-4 mb-6 text-sm text-gray-600">
                                <p className="font-semibold text-amber-700 bg-amber-50 p-3 rounded-xl border border-amber-200">
                                    You have 5 minutes to complete the payment or your appointment request will be automatically removed.
                                </p>
                                
                                <div className="space-y-3">
                                    <div className="flex gap-3 items-start bg-gray-50 p-3 rounded-xl border border-gray-100">
                                        <div className="mt-0.5"><AlertCircle size={18} className="text-emerald-600" /></div>
                                        <div>
                                            <p className="font-semibold text-gray-900 mb-1">Half Payment (50%)</p>
                                            <p className="text-xs">Secure your appointment and send your details to the doctor. The remaining balance must be paid at the clinic after approval.</p>
                                        </div>
                                    </div>
                                    
                                    <div className="flex gap-3 items-start bg-gray-50 p-3 rounded-xl border border-gray-100">
                                        <div className="mt-0.5"><Check size={18} className="text-emerald-600" /></div>
                                        <div>
                                            <p className="font-semibold text-gray-900 mb-1">Full Payment (100%)</p>
                                            <p className="text-xs">Pay the complete fee in a single step now.</p>
                                        </div>
                                    </div>
                                </div>
                                
                                <p className="text-xs text-center text-gray-500 font-medium">
                                    Note: Cancellations are non-refundable.
                                </p>
                            </div>

                            <div className="flex flex-col gap-3">
                                <button
                                    onClick={() => handlePaymentSelection('full')}
                                    disabled={submitLoading}
                                    className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold transition-all shadow-lg shadow-emerald-600/20 active:scale-[0.98]"
                                >
                                    Pay Full (100%)
                                </button>
                                <button
                                    onClick={() => handlePaymentSelection('half')}
                                    disabled={submitLoading}
                                    className="w-full py-3.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl font-bold transition-all active:scale-[0.98]"
                                >
                                    Pay Half (50%)
                                </button>
                                <button
                                    onClick={() => {
                                        setShowPaymentModal(false);
                                        // Also trigger deletion since they explicitly cancelled
                                        fetch(`/api/cancleAppointment/${hospCode}/${pendingPaymentData.email}`, { method: 'POST' });
                                        toast.error("Payment canceled. Appointment removed.");
                                        setPendingPaymentData(null);
                                        setSubmitLoading(false);
                                    }}
                                    disabled={submitLoading}
                                    className="w-full py-2 text-gray-500 hover:text-gray-700 font-medium text-sm transition-colors mt-2"
                                >
                                    Cancel & Go Back
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}

function CreatePatient() {
    return (
        <Suspense fallback={<Loader variant="fullpage" message="Loading Registration..." />}>
            <CreatePatientForm />
        </Suspense>
    );
}

export default CreatePatient;
