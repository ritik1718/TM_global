'use client'
import React from 'react';
import { useSession, signIn } from "next-auth/react"
import { useState, useEffect } from 'react'
import Image from 'next/image'
import moment from 'moment'
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
// Importing necessary icons from lucide-react
import { Calendar, XCircle, FileClock, History, Check, Pencil, Download, Ban, CalendarPlus, CalendarX2, ArrowRight, UserCircle, MapPin, Phone, Mail, Activity, Lock, Clock, CreditCard, ShieldCheck, AlertTriangle } from 'lucide-react';
import GenerateReport from '@/components/generateReport';
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import Loader from '@/components/Loader';
import { cachedFetch, invalidatePatientCache } from '@/app/lib/apiCache';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// --- Reusable Appointment Status Component ---
const AppointmentStatus = ({ status }) => {
    const steps = ['Not Approved', 'Approved', 'ALLDONE'];
    const isCanceled = status === 'CANCELED';
    let currentIndex = steps.indexOf(status);

    if (isCanceled) currentIndex = -1;

    const statusConfig = {
        'Not Approved': { icon: <FileClock className="w-5 h-5 md:w-6 md:h-6" />, text: "Pending doctor's approval" },
        'Approved': { icon: <Calendar className="w-5 h-5 md:w-6 md:h-6" />, text: "Your appointment is confirmed" },
        'ALLDONE': { icon: <Check className="w-5 h-5 md:w-6 md:h-6" />, text: "Appointment completed" },
        'CANCELED': { icon: <Ban className="w-5 h-5 md:w-6 md:h-6" />, text: "This appointment has been canceled" }
    };
    const currentStatusInfo = statusConfig[status];

    return (
        <div className="bg-gray-50/40 border border-gray-100 p-6 md:p-8 rounded-[2rem] mb-6">
            <h3 className="text-sm md:text-base font-bold text-gray-900 px-1 border-b border-gray-100 pb-2 md:pb-4 mb-8">Appointment Journey</h3>
            
            {/* Minimal Progress Bar */}
            <div className="relative flex items-center justify-between w-full mb-4 px-2 sm:px-6">
                <div className="absolute left-4 right-4 sm:left-8 sm:right-8 top-1/2 h-px bg-gray-200 transform -translate-y-1/2"></div>
                {steps.map((step, index) => {
                    const isCompleted = !isCanceled && index <= currentIndex;
                    const isCurrent = !isCanceled && index === currentIndex;
                    return (
                        <div key={step} className="relative z-10 flex flex-col items-center gap-3">
                            <div className={`w-3 h-3 rounded-full transition-all duration-300 ring-4 ring-white ${isCompleted ? 'bg-emerald-600' : 'bg-gray-300'}`}></div>
                            <span className={`absolute top-6 whitespace-nowrap text-[10px] sm:text-xs font-semibold tracking-wider ${isCurrent ? 'text-emerald-700 font-bold' : isCompleted ? 'text-gray-900' : 'text-gray-400'}`}>
                                {step}
                            </span>
                        </div>
                    );
                })}
            </div>
            
            <div className="mt-16 pt-6 border-t border-gray-100">
                {currentStatusInfo && (
                    <div className={`flex items-center gap-3 p-4 rounded-2xl ${isCanceled ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}>
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isCanceled ? 'bg-red-100 text-red-500' : 'bg-white shadow-sm text-emerald-600'}`}>
                            {currentStatusInfo.icon}
                        </div>
                        <p className="font-semibold text-sm sm:text-base">{currentStatusInfo.text}</p>
                    </div>
                )}
            </div>
        </div>
    );
};

// --- Reusable Action Buttons Component ---
const ActionButtons = ({ status, handlers, email, latestPrescriptionPdf, patientDates }) => {
    const { PostCancleStatus, PostPatientDate, clearPatientDates, patientDate, handlePtDate, bookFollowUp } = handlers;
    
    // Common mobile-app input classes
    const inputClasses = "w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 transition-all placeholder-gray-400";
    
    return (
        <div className="bg-gray-50/40 border border-gray-100 p-6 md:p-8 rounded-[2rem] mb-6">
             <h3 className="text-sm md:text-base font-bold text-gray-900 px-1 border-b border-gray-100 pb-2 md:pb-4 mb-4">Available Actions</h3>
            
             <div className="flex flex-col sm:flex-row flex-wrap gap-3 mb-6">
                <Link href={`/editCustomer/${email}`} className="w-full sm:w-auto">
                    <button className="w-full justify-center flex items-center gap-2 px-5 py-3 bg-white border border-gray-200 hover:border-emerald-200 hover:bg-emerald-50 text-gray-700 rounded-xl text-sm font-semibold transition-all shadow-sm">
                        <Pencil size={18} className="text-gray-400" /> Edit Profile
                    </button>
                </Link>
                
                {status === 'Approved' && (
                    <button onClick={PostCancleStatus} className="w-full sm:w-auto justify-center flex items-center gap-2 px-5 py-3 bg-white border border-gray-200 hover:border-red-200 hover:bg-red-50 text-red-600 rounded-xl text-sm font-semibold transition-all shadow-sm">
                        <XCircle size={18} /> Cancel Appointment
                    </button>
                )}
                
                {patientDates?.length > 0 && (
                       <button onClick={clearPatientDates} className="w-full sm:w-auto justify-center flex items-center gap-2 px-5 py-3 bg-white border border-gray-200 hover:border-red-200 hover:bg-red-50 text-gray-700 rounded-xl text-sm font-semibold transition-all shadow-sm">
                            <CalendarX2 size={18} className="text-gray-400" /> Clear Dates
                       </button>
                )}
                
                {status === 'ALLDONE' && (
                       <button onClick={bookFollowUp} className="w-full sm:w-auto justify-center flex items-center gap-2 px-5 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-bold transition-all shadow-md active:scale-[0.98]">
                            <History size={18} /> Request Follow-up
                       </button>
                )}
                
                {latestPrescriptionPdf && (
                       <a href={latestPrescriptionPdf} target="_blank" rel="noopener noreferrer" className="w-full sm:w-auto justify-center flex items-center gap-2 px-5 py-3 bg-emerald-600 text-white hover:bg-emerald-500 rounded-xl text-sm font-bold transition-all shadow-md active:scale-[0.98]">
                            <Download size={18} /> Prescription
                       </a>
                )}
            </div>

            {(status === 'Approved' || status === 'CANCELED' || status === 'Not Approved') && (
                <div className="flex flex-col sm:flex-row gap-3 items-center p-5 bg-white border border-gray-100 shadow-sm rounded-2xl">
                    <input type="date" onChange={handlePtDate} value={patientDate} className={inputClasses}/>
                    <button onClick={PostPatientDate} className="w-full sm:w-auto shrink-0 flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 text-white text-sm font-bold shadow-md hover:bg-emerald-500 hover:shadow-lg transition-all active:scale-[0.98]">
                        <CalendarPlus size={18} /> Reschedule
                    </button>
                </div>
            )}
        </div>
    );
};

// --- Payment Banner for halfPaid patients ---
const PaymentBanner = ({ patientInfo, hospCode, onPaymentSuccess }) => {
    const [paying, setPaying] = useState(false);

    const loadRazorpayScript = () => new Promise((resolve) => {
        if (window.Razorpay) return resolve(true);
        const script = document.createElement('script');
        script.src = 'https://checkout.razorpay.com/v1/checkout.js';
        script.onload = () => resolve(true);
        script.onerror = () => resolve(false);
        document.body.appendChild(script);
    });

    const handleRemainingPayment = async () => {
        setPaying(true);
        try {
            const rzRes = await loadRazorpayScript();
            if (!rzRes) throw new Error('Razorpay SDK failed to load.');

            // Get doctor to determine fee
            const doctorId = patientInfo.doctors?.[0]?._id || patientInfo.doctors?.[0];
            if (!doctorId) throw new Error('No doctor assigned. Cannot process payment.');

            // Create full-payment order (remaining 50%)
            const orderRes = await fetch('/api/create-razorpay-order', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ doctorId: doctorId.toString(), paymentType: 'half' }) // pay remaining half
            });
            const orderData = await orderRes.json();
            if (!orderRes.ok) throw new Error(orderData.message || 'Failed to create order');

            const options = {
                key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
                amount: orderData.amount,
                currency: orderData.currency,
                name: 'Time Matters Clinic',
                description: 'Remaining Balance — Final Payment',
                order_id: orderData.orderId,
                handler: async function (response) {
                    const updatingToast = toast.loading('Verifying payment...');
                    try {
                        const patchRes = await fetch(`/api/customers/${hospCode}`, {
                            method: 'PATCH',
                            headers: { 'content-type': 'application/json' },
                            body: JSON.stringify({
                                email: patientInfo.email,
                                razorpayOrderId: response.razorpay_order_id,
                                razorpayPaymentId: response.razorpay_payment_id,
                                feePaid: (patientInfo.feePaid || 0) + orderData.amount / 100,
                                paymentStatus: 'fullPaid'
                            })
                        });
                        const patchData = await patchRes.json();
                        toast.dismiss(updatingToast);
                        if (!patchRes.ok) {
                            toast.error(patchData.message || 'Payment verified but failed to update. Contact support.');
                        } else {
                            toast.success('🎉 Full payment done! Your appointment is fully confirmed.');
                            invalidatePatientCache(hospCode, patientInfo.email);
                            onPaymentSuccess();
                        }
                    } catch (e) {
                        toast.dismiss(updatingToast);
                        toast.error('Failed to verify payment. Please contact support.');
                    }
                },
                modal: { ondismiss: () => setPaying(false) },
                prefill: {
                    name: patientInfo.name,
                    email: patientInfo.email,
                    contact: patientInfo.phone
                },
                theme: { color: '#019863' }
            };

            const paymentObject = new window.Razorpay(options);
            paymentObject.on('payment.failed', (r) => {
                toast.error(`Payment failed: ${r.error.description}`);
                setPaying(false);
            });
            paymentObject.open();
            setTimeout(() => setPaying(false), 1000);
        } catch (err) {
            toast.error(err.message);
            setPaying(false);
        }
    };

    return (
        <div className="mb-6 rounded-[2rem] overflow-hidden border border-amber-200 shadow-sm">
            {/* Top info strip */}
            <div className="bg-amber-50 px-6 py-4 border-b border-amber-200 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                    <p className="text-sm font-bold text-amber-800">Half Payment Received — Balance Pending</p>
                    <p className="text-xs text-amber-600 mt-0.5">Amount paid so far: <span className="font-bold">₹{patientInfo.feePaid || 0}</span></p>
                </div>
                <span className="ml-auto text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-300 px-2.5 py-1 rounded-full uppercase tracking-wider">halfPaid</span>
            </div>

            {/* Body */}
            <div className="bg-white px-6 py-5 space-y-5">
                {/* Info cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex gap-3 items-start bg-emerald-50 p-4 rounded-2xl border border-emerald-100">
                        <ShieldCheck className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
                        <div>
                            <p className="text-sm font-bold text-gray-900 mb-0.5">Your appointment is approved! 🎉</p>
                            <p className="text-xs text-gray-500 leading-relaxed">Your time slot will be fixed by the doctor. To confirm your visit, please complete the remaining payment.</p>
                        </div>
                    </div>
                    <div className="flex gap-3 items-start bg-gray-50 p-4 rounded-2xl border border-gray-100">
                        <CreditCard className="w-5 h-5 text-gray-400 mt-0.5 shrink-0" />
                        <div>
                            <p className="text-sm font-bold text-gray-900 mb-0.5">Two Options Available</p>
                            <p className="text-xs text-gray-500 leading-relaxed">
                                <span className="font-semibold text-emerald-700">Pay now online</span> and walk in ready, or pay the remaining balance <span className="font-semibold text-gray-700">at the hospital</span> before meeting the doctor.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Warning note */}
                <p className="text-xs text-gray-400 text-center">
                    ⚠️ The doctor will only give you their time after full payment is received — either online or at the counter.
                </p>

                {/* CTA */}
                <button
                    onClick={handleRemainingPayment}
                    disabled={paying}
                    className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl font-bold text-base transition-all shadow-lg shadow-emerald-600/20 active:scale-[0.98] disabled:opacity-70 flex items-center justify-center gap-2"
                >
                    {paying ? (
                        <><div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /><span>Processing...</span></>
                    ) : (
                        <><CreditCard className="w-5 h-5" /><span>Pay Remaining Balance Online</span></>
                    )}
                </button>
            </div>
        </div>
    );
};

// --- Main Dashboard Component for Patients ---
const Dashboard = () => {
  const { data: session, status } = useSession();
  const { hospCode, isLoading: hospCodeLoading } = useHospCode();
  const router = useRouter();
  
  const [DRdates, setDRdates] = useState({ date: [], time: [], prescription: [] });
  const [patientInfo, setPatientInfo] = useState({
    name: '', gender: '', dob: '', notRegistered: false,
    appointmentStatus: "", profilePicture: "", phone: '', email: '',
    localaddress: '', city: '', state: '', allergy: '', patientDR: '',
    patientDates: [], prescriptionPDF: [], doctors: [],
    paymentStatus: '', feePaid: 0
  });
  const [age, setAge] = useState("");
  const [patientDate, setPatientdate] = useState("");
  const [accessCodes, setAccessCodes] = useState([]);

  const Pemail = session?.user?.email;

  useEffect(() => {
    if (status === 'loading' || hospCodeLoading) return;
    if (!hospCode && status === 'authenticated') router.push('/hospitals');
  }, [hospCode, hospCodeLoading, status, router]);

  const handlePtDate = (e) => setPatientdate(e.target.value);

  const PostPatientDate = async () => {
    try {
      const res = await fetch(`/api/PatientDate/${hospCode}/${Pemail}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ PatientDate: patientDate })
      });
      const details = await res.json();
      if (details.error) alert(details.error); else alert(details.message);
      setPatientdate("");
      // ✅ Invalidate cache so refresh() fetches fresh data
      invalidatePatientCache(hospCode, Pemail);
      refresh();
    } catch (error) { console.error(error); }
  }

  const clearPatientDates = async () => {
    try {
      const res = await fetch(`/api/PatientDate/${hospCode}/${Pemail}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.error) alert(data.error); else alert(data.message);
      // ✅ Invalidate cache so refresh() fetches fresh data
      invalidatePatientCache(hospCode, Pemail);
      refresh();
    } catch (error) { console.error(error); }
  }

  const PostCancleStatus = async () => {
    try {
      const res = await fetch(`/api/cancleAppointment/${hospCode}/${Pemail}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
      });
      const details = await res.json();
      if (details.error) alert(details.error); else alert(details.message);
      // ✅ Invalidate cache so refresh() fetches fresh data
      invalidatePatientCache(hospCode, Pemail);
      refresh();
    } catch (error) { console.error(error); }
  }

  const bookFollowUp = async () => {
    try {
        const res = await fetch(`/api/Not-Approved-Post/${hospCode}/${Pemail}`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({})
        });
        const details = await res.json();
        if (details.error) alert(details.error);
        else alert(details.message || "Follow-up requested successfully! Your appointment is now pending approval.");
        // ✅ Invalidate cache so refresh() fetches fresh data
        invalidatePatientCache(hospCode, Pemail);
        refresh();
    } catch (error) { console.error(error); alert("An error occurred."); }
  }

  const getPatientByGmail = async () => {
    try {
      // ✅ Cache with 5-minute TTL (300 000 ms).
      // After any mutation the caller must first call
      // invalidatePatientCache(hospCode, Pemail) so this returns fresh data.
      const TTL_5MIN = 5 * 60 * 1000;
      const patientData = await cachedFetch(
        `/api/${hospCode}/${Pemail}`,
        {},       // no special fetch options needed
        TTL_5MIN
      );
      if (patientData.customer) {
        setPatientInfo({
          ...patientData.customer,
          notRegistered: false,
          patientDates: patientData.customer.PatientDate || [],
          prescriptionPDF: patientData.customer.prescriptionPDF || []
        });
        setDRdates({
          date: patientData.customer.Pdate || [],
          time: patientData.customer.Ptime || [],
          prescription: patientData.customer.Prescription || []
        });
      } else {
        setPatientInfo({ notRegistered: true });
      }
    } catch (error) { 
      console.error(error);
      setPatientInfo({ notRegistered: true });
    }
  }
  
  const fetchAccessCodes = async () => {
    try {
        const response = await fetch('/api/invitations/patient-codes');
        if (response.ok) {
            const data = await response.json();
            setAccessCodes(data.data || []);
        }
    } catch (error) { console.error(error); }
  }

  const refresh = () => {
    if (status === "authenticated" && Pemail && hospCode) {
      getPatientByGmail();
      fetchAccessCodes();
    }
  }

  useEffect(() => { refresh(); }, [status, Pemail, hospCode]);
  useEffect(() => { if (patientInfo.dob) setAge(moment().diff(moment(patientInfo.dob), 'years')); }, [patientInfo.dob]);

  if (status === "loading" || hospCodeLoading) {
    return <Loader variant="fullpage" message="Loading Dashboard…" submessage="Fetching your patient records securely." />;
  }

  if (status === "unauthenticated") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA]">
        <button onClick={() => signIn()} className="px-6 py-2.5 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors text-sm font-semibold">
          Sign In
        </button>
      </div>
    );
  }

  if (!hospCode) return null;
  
  const latestPrescriptionPdf = patientInfo.prescriptionPDF?.length > 0 ? patientInfo.prescriptionPDF.at(-1) : null;
  const actionHandlers = { PostCancleStatus, PostPatientDate, clearPatientDates, patientDate, handlePtDate, bookFollowUp };

  return (
    <div className="min-h-screen bg-white font-sans pb-24">


      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 md:mt-10">
        <div className="flex flex-col lg:flex-row gap-8">
          
          {/* LEFT SIDEBAR - PROFILE (30%) */}
          {!patientInfo.notRegistered && (
          <div className="lg:w-[32%] shrink-0">
            <div className="sticky top-6 space-y-6">
                
                {/* Profile Card */}
                <div className="bg-gray-50/40 border border-gray-100 p-6 sm:p-8 rounded-[2rem] flex flex-col items-center w-full">
                    <div className="relative w-28 h-28 sm:w-32 sm:h-32 mb-4 group">
                        <div className="w-full h-full rounded-full bg-emerald-50 flex items-center justify-center border-4 border-emerald-100 overflow-hidden shadow-md transition-all group-hover:border-emerald-300">
                            {patientInfo.profilePicture ? (
                                <Image src={patientInfo.profilePicture} alt={patientInfo.name} fill className="object-cover" />
                            ) : (
                                <UserCircle className="w-12 h-12 text-emerald-400" strokeWidth={1} />
                            )}
                        </div>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-1 tracking-tight text-center">{patientInfo.name || 'Unknown Patient'}</h2>
                    <p className="text-[11px] sm:text-[12px] font-bold text-emerald-600 uppercase tracking-widest">
                        {patientInfo.gender || 'N/A'} • {age ? `${age} YRS` : 'N/A'}
                    </p>
                </div>
                
                {/* Details Card */}
                <div className="bg-gray-50/40 border border-gray-100 p-6 sm:p-8 rounded-[2rem] w-full">
                    <h3 className="text-sm font-bold text-gray-900 px-1 border-b border-gray-100 pb-3 mb-5">Contact & Details</h3>
                    <ul className="space-y-6">
                        <li className="flex gap-4 items-start">
                            <Mail className="w-4 h-4 text-emerald-500 mt-1 shrink-0" />
                            <div className="min-w-0">
                                <p className="text-[10px] sm:text-[11px] uppercase font-bold text-gray-400 tracking-wider">Email Address</p>
                                <p className="text-sm text-gray-900 truncate font-medium">{patientInfo.email || 'N/A'}</p>
                            </div>
                        </li>
                        <li className="flex gap-4 items-start">
                            <Phone className="w-4 h-4 text-emerald-500 mt-1 shrink-0" />
                            <div className="min-w-0">
                                <p className="text-[10px] sm:text-[11px] uppercase font-bold text-gray-400 tracking-wider">Phone</p>
                                <p className="text-sm text-gray-900 font-medium">{patientInfo.phone || 'N/A'}</p>
                            </div>
                        </li>
                        <li className="flex gap-4 items-start">
                            <MapPin className="w-4 h-4 text-emerald-500 mt-1 shrink-0" />
                            <div className="min-w-0">
                                <p className="text-[10px] sm:text-[11px] uppercase font-bold text-gray-400 tracking-wider">Home Address</p>
                                <p className="text-sm text-gray-900 leading-relaxed font-medium">
                                    {patientInfo.localaddress ? `${patientInfo.localaddress}, ${patientInfo.city}, ${patientInfo.state}` : 'N/A'}
                                </p>
                            </div>
                        </li>
                        <li className="flex gap-4 items-start">
                            <Activity className="w-4 h-4 text-emerald-500 mt-1 shrink-0" />
                            <div className="min-w-0">
                                <p className="text-[10px] sm:text-[11px] uppercase font-bold text-gray-400 tracking-wider">Allergies</p>
                                <p className="text-sm text-emerald-700 font-bold">{patientInfo.allergy || 'None Reported'}</p>
                            </div>
                        </li>
                    </ul>

                    {patientInfo.doctors?.length > 0 && (
                        <div className="mt-8 pt-6 border-t border-gray-100">
                            <p className="text-[10px] sm:text-[11px] uppercase font-bold text-gray-400 tracking-wider mb-4">Assigned Doctors</p>
                            <div className="flex flex-col gap-3">
                                {patientInfo.doctors.map((d, i) => (
                                    <div key={i} className="text-sm text-gray-900 font-bold bg-white px-4 py-2.5 rounded-xl border border-gray-100 shadow-sm">
                                        Dr. {d.name}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
          </div>
          )}
          
          {/* RIGHT MAIN PANEL (68%) */}
          <div className="lg:flex-1 lg:min-w-0">
            {patientInfo.notRegistered ? (
                 <div className="mt-12 flex flex-col items-center text-center p-12 bg-gray-50 border border-gray-100 rounded-[2.5rem] mx-auto max-w-2xl w-full shadow-sm">
                     <div className="w-20 h-20 bg-white shadow-sm border border-gray-100 rounded-3xl flex items-center justify-center mb-6 text-emerald-500">
                         <UserCircle className="w-10 h-10" />
                     </div>
                     <h2 className="text-2xl font-bold text-gray-900 mb-3">Appointment Not Found</h2>
                     <p className="text-base text-gray-500 max-w-sm leading-relaxed mb-8">Your appointment does not exist. First book an appointment.</p>
                     <Link href="/Register" className="px-8 py-3.5 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-500 transition-colors shadow-md text-sm uppercase tracking-wider">Book Appointment</Link>
                 </div>
            ) : (patientInfo.appointmentStatus === 'Approved' || patientInfo.appointmentStatus === 'ALLDONE') ? (
                 <>
                     {/* Next Appointment Card */}
                     {patientInfo.appointmentStatus === 'Approved' && DRdates.date.length > 0 && (
                         <div className="bg-gradient-to-br from-emerald-600 to-emerald-800 rounded-[2rem] p-6 sm:p-8 text-white mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 shadow-md">
                             <div>
                                 <div className="inline-block border border-emerald-400/30 bg-emerald-700/30 text-emerald-100 font-semibold text-[10px] px-2.5 py-0.5 rounded-full tracking-widest uppercase mb-3 flex items-center gap-2 w-max">
                                     <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full"></span> Next Appointment
                                 </div>
                                 <p className="font-extrabold text-2xl sm:text-3xl tracking-tight filter drop-shadow-sm">{moment(DRdates.date.at(-1)).format('MMMM Do, YYYY')}</p>
                             </div>
                             <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-4 shrink-0 w-full sm:w-auto">
                                <p className="text-[10px] text-emerald-100 uppercase tracking-wider mb-1 font-bold">Time & Provider</p>
                                <p className="text-sm font-semibold flex items-center gap-2">
                                    <Clock className="w-4 h-4 text-emerald-300" /> {DRdates.time.at(-1)} 
                                    <span className="text-emerald-300 opacity-50">•</span> 
                                    Dr. {patientInfo.doctors?.[0]?.name || '...'}
                                </p>
                             </div>
                         </div>
                     )}

                     {/* Half-paid payment banner — only on Tier5 + halfPaid + Approved */}
                     {process.env.NEXT_PUBLIC_TIER5_HOSPCODE &&
                      patientInfo.paymentStatus === 'halfPaid' &&
                      patientInfo.appointmentStatus === 'Approved' && (
                         <PaymentBanner
                             patientInfo={patientInfo}
                             hospCode={hospCode}
                             onPaymentSuccess={() => window.location.reload()}
                         />
                     )}

                     {/* fullPaid success badge */}
                     {process.env.NEXT_PUBLIC_TIER5_HOSPCODE &&
                      patientInfo.paymentStatus === 'fullPaid' && (
                         <div className="mb-6 flex items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-[2rem] px-6 py-4">
                             <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0">
                                 <ShieldCheck className="w-5 h-5 text-emerald-600" />
                             </div>
                             <div>
                                 <p className="text-sm font-bold text-emerald-800">Full Payment Received ✅</p>
                                 <p className="text-xs text-emerald-600 mt-0.5">Total paid: ₹{patientInfo.feePaid || 0}. You're all set — just show up at your appointment!</p>
                             </div>
                             <span className="ml-auto text-[10px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-300 px-2.5 py-1 rounded-full uppercase tracking-wider">fullPaid</span>
                         </div>
                     )}
                     
                     <AppointmentStatus status={patientInfo.appointmentStatus} />
                     <ActionButtons status={patientInfo.appointmentStatus} handlers={actionHandlers} email={Pemail} latestPrescriptionPdf={latestPrescriptionPdf} patientDates={patientInfo.patientDates} />
                     
                     <div className="mb-6">
                        <GenerateReport patientInfo={patientInfo} isProcessing={false} />
                     </div>
                 </>
            ) : patientInfo.appointmentStatus === 'CANCELED' ? (
                 <div className="mt-8 flex flex-col items-center text-center p-8 bg-red-50 border border-red-100 rounded-3xl">
                     <div className="w-16 h-16 bg-white shadow-sm border border-red-100 rounded-2xl flex items-center justify-center mb-5 text-red-500">
                         <XCircle className="w-8 h-8" />
                     </div>
                     <h2 className="text-xl font-bold text-gray-900 mb-2">Appointment Canceled</h2>
                     <p className="text-sm text-gray-500 max-w-xs leading-relaxed">
                         Your appointment is canceled by the hospital. Contact the hospital for appointment approval.
                     </p>
                 </div>
            ) : (
                 <div className="mt-8 flex flex-col items-center text-center p-8 bg-gray-50 border border-gray-100 rounded-3xl">
                     <div className="w-16 h-16 bg-white shadow-sm border border-gray-100 rounded-2xl flex items-center justify-center mb-5 text-emerald-500">
                         <Clock className="w-8 h-8" />
                     </div>
                     <h2 className="text-xl font-bold text-gray-900 mb-2">Pending Approval</h2>
                     <p className="text-sm text-gray-500 max-w-xs leading-relaxed">
                         Your request is currently being reviewed by the clinic/Hospital. Once approved, your detailed will become active here and you can see your appointment details.
                     </p>
                 </div>
            )}

            {DRdates.prescription?.length > 0 && (patientInfo.appointmentStatus === 'Approved' || patientInfo.appointmentStatus === 'ALLDONE') && (
              <div className="bg-gray-50/40 border border-gray-100 p-6 md:p-8 rounded-[2rem] mb-6">
                <h3 className="text-sm md:text-base font-bold text-gray-900 px-1 border-b border-gray-100 pb-2 md:pb-4 mb-4">Medical Prescriptions</h3>
                <div className="space-y-6">
                  {DRdates.prescription.map((table, tableIndex) => (
                    <div key={tableIndex}>
                      <h4 className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider mb-2 px-1">
                        Prescription Set {DRdates.prescription.length - tableIndex}
                      </h4>
                      <div className="bg-white border border-gray-100 rounded-2xl shadow-sm">
                        <div className="overflow-x-auto scrollbar-none rounded-2xl w-full">
                          <table className="min-w-full text-left whitespace-nowrap">
                            <thead className="bg-emerald-50/50 border-b border-gray-100">
                              <tr>
                                <th className="px-5 py-3.5 text-[11px] font-bold text-gray-500 uppercase tracking-wider">Medicine</th>
                                <th className="px-5 py-3.5 text-[11px] font-bold text-gray-500 uppercase tracking-wider">Dose</th>
                                <th className="px-5 py-3.5 text-[11px] font-bold text-gray-500 uppercase tracking-wider">Frequency</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                              {Array.isArray(table) && table.map((item, itemIndex) => (
                                <tr key={itemIndex} className="hover:bg-gray-50/50 transition-colors">
                                  <td className="px-5 py-4 text-sm font-semibold text-gray-900">{item.medicine}</td>
                                  <td className="px-5 py-4 text-sm text-gray-600">{item.dose}</td>
                                  <td className="px-5 py-4 text-sm text-gray-600">{item.frequency}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!patientInfo.notRegistered && accessCodes.length > 0 && (
                <div className="bg-gray-50/40 border border-gray-100 p-6 md:p-8 rounded-[2rem]">
                    <div className="px-1 border-b border-gray-100 pb-2 md:pb-4 mb-4 flex items-center gap-2">
                        <Lock className="w-5 h-5 text-gray-400" />
                        <h3 className="text-sm md:text-base font-bold text-gray-900">Share Access Codes</h3>
                    </div>
                    <p className="text-sm text-gray-500 mb-6 leading-relaxed">
                        These secure codes grant temporary read access to your medical history across networked clinics.
                    </p>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {accessCodes.map((codeItem) => (
                            <div key={codeItem._id} className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm hover:border-emerald-200 transition-colors">
                                <div className="flex items-center justify-between mb-4">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Pin</span>
                                    {codeItem.status === 'pending' ? (
                                        <span className="text-[10px] font-bold text-amber-600 uppercase flex items-center gap-1.5 bg-amber-50 px-2.5 py-1 rounded-lg">
                                            <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-pulse"></span> Pending
                                        </span>
                                    ) : (
                                        <span className="text-[10px] font-bold text-emerald-600 uppercase flex items-center gap-1.5 bg-emerald-50 px-2.5 py-1 rounded-lg">
                                            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></span> Active
                                        </span>
                                    )}
                                </div>
                                
                                <p className="text-3xl font-mono tracking-widest text-emerald-900 font-extrabold mb-4">{codeItem.invitationCode}</p>
                                
                                <div className="pt-4 border-t border-gray-100 flex flex-col gap-2">
                                    <p className="text-xs text-gray-500 flex justify-between items-center">
                                        Target Hub <span className="font-semibold text-gray-900">{codeItem.toHospCode}</span>
                                    </p>
                                    <p className="text-xs text-gray-500 flex justify-between items-center">
                                        Physician <span className="font-semibold text-gray-900">{codeItem.toDoctorEmail.split('@')[0]}</span>
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
            
          </div>
        </div>
      </div>
      <ToastContainer position="bottom-center" autoClose={4000} hideProgressBar theme="light" />
    </div>
  );
};

export default Dashboard;
