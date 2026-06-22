'use client'
import React from 'react';
import { useSession, signIn } from "next-auth/react"
import { useState, useEffect } from 'react'
import Image from 'next/image'
import moment from 'moment'
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
// Importing necessary icons from lucide-react
import { Calendar, XCircle, FileClock, History, Check, Pencil, Download, Ban, CalendarPlus, CalendarX2, ArrowRight, UserCircle, MapPin, Phone, Mail, Activity, Lock, Clock } from 'lucide-react';
import GenerateReport from '@/components/generateReport';
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import Loader from '@/components/Loader';

// --- NEW: Import the uploader component ---
import DocumentUploader from '@/components/DocumentUploader'; // Adjust the path if needed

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
const ActionButtons = ({ status, handlers, email, latestPrescriptionPdf, patientDates, userRole }) => {
    const { PostCancleStatus, PostPatientDate, clearPatientDates, patientDate, handlePtDate } = handlers;
    
    // Common mobile-app input classes
    const inputClasses = "w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 transition-all placeholder-gray-400";
    
    const isDoctorOrAdmin = userRole === 'doctor' || userRole === 'admin';

    return (

        <div className="bg-gray-50/40 border border-gray-100 p-6 md:p-8 rounded-[2rem] mb-6">
             <h3 className="text-sm md:text-base font-bold text-gray-900 px-1 border-b border-gray-100 pb-2 md:pb-4 mb-4">Available Actions</h3>
            
             <div className="flex flex-col sm:flex-row flex-wrap gap-3 mb-6">
                <Link href={`/editCustByDoct/${email}`} className="w-full sm:w-auto">
                    <button className="w-full justify-center flex items-center gap-2 px-5 py-3 bg-white border border-gray-200 hover:border-emerald-200 hover:bg-emerald-50 text-gray-700 rounded-xl text-sm font-semibold transition-all shadow-sm">
                        <Pencil size={18} className="text-gray-400" /> Edit Profile
                    </button>
                </Link>
                
                {status === 'Approved' && (
                    <button onClick={PostCancleStatus} className="w-full sm:w-auto justify-center flex items-center gap-2 px-5 py-3 bg-white border border-gray-200 hover:border-red-200 hover:bg-red-50 text-red-600 rounded-xl text-sm font-semibold transition-all shadow-sm">
                        <XCircle size={18} /> Cancel Appointment
                    </button>
                )}
                
                {!isDoctorOrAdmin && patientDates?.length > 0 && (
                       <button onClick={clearPatientDates} className="w-full sm:w-auto justify-center flex items-center gap-2 px-5 py-3 bg-white border border-gray-200 hover:border-red-200 hover:bg-red-50 text-gray-700 rounded-xl text-sm font-semibold transition-all shadow-sm">
                            <CalendarX2 size={18} className="text-gray-400" /> Clear Dates
                       </button>
                )}
                
                {!isDoctorOrAdmin && status === 'ALLDONE' && (
                       <button onClick={PostPatientDate} className="w-full sm:w-auto justify-center flex items-center gap-2 px-5 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-bold transition-all shadow-md active:scale-[0.98]">
                            <History size={18} /> Book Follow-up
                       </button>
                )}
                
                {!isDoctorOrAdmin && latestPrescriptionPdf && (
                       <a href={latestPrescriptionPdf} target="_blank" rel="noopener noreferrer" className="w-full sm:w-auto justify-center flex items-center gap-2 px-5 py-3 bg-emerald-600 text-white hover:bg-emerald-500 rounded-xl text-sm font-bold transition-all shadow-md active:scale-[0.98]">
                            <Download size={18} /> Prescription
                       </a>
                )}
            </div>

            {!isDoctorOrAdmin && (status === 'Approved' || status === 'CANCELED' || status === 'Not Approved') && (
                <div className="flex flex-col sm:flex-row gap-3 items-center p-5 bg-white border border-gray-100 shadow-sm rounded-2xl">
                    <input type="date" onChange={handlePtDate} value={patientDate} className={inputClasses}/>
                    <button onClick={PostPatientDate} className="w-full sm:w-auto shrink-0 flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 text-white text-sm font-bold shadow-md hover:bg-emerald-500 hover:shadow-lg transition-all active:scale-[0.98]">
                        <CalendarPlus size={18} /> Request Reschedule
                    </button>
                </div>
            )}
        </div>
    );
};

// --- Main Dashboard Component ---
const Dashboard = () => {
    const { data: session, status } = useSession();
    const { hospCode, isLoading: hospCodeLoading } = useHospCode();
    const router = useRouter(); 
    const params = useParams();
    const Pemail = params.patientEmail;

    const [patientInfo, setPatientInfo] = useState(null);
    const [age, setAge] = useState("");
    const [patientDate, setPatientdate] = useState("");
    const [doctorInfo, setDoctorInfo] = useState(null);
    
    // --- MODIFIED: getPatientByGmail is now wrapped in useCallback for stability ---
    const getPatientByGmail = React.useCallback(async () => {
        if (!Pemail || !hospCode) return;
        try {
            const patientRes = await fetch(`/api/${hospCode}/${Pemail}`);
            const patientData = await patientRes.json();
            if (patientData.customer) {
                setPatientInfo({
                    ...patientData.customer,
                    notRegistered: false,
                    patientDates: patientData.customer.PatientDate || [],
                    prescriptionPDF: patientData.customer.prescriptionPDF || [],
                    // --- NEW: Ensure documents array exists ---
                    documents: patientData.customer.documents || [] 
                });
                // We no longer need an extra fetch since the backend organically deep-populates all assigned doctors
            } else {
                setPatientInfo({ notRegistered: true });
                setDoctorInfo(null);
            }
        } catch (error) {
            console.error("Error fetching patient data:", error);
        }
    }, [Pemail, hospCode]);

    // Hospital selection check
    useEffect(() => {
        if (status === 'loading' || hospCodeLoading) return;
        if (!hospCode && status === 'authenticated') {
            router.push('/hospitals');
        }
    }, [hospCode, hospCodeLoading, status, router]);

    // Authorization useEffect
    useEffect(() => {
        if (status === 'loading' || !Pemail || hospCodeLoading) return;
        const isAuthorized = session?.user?.role === 'admin' || session?.user?.role === 'doctor' || session?.user?.role === 'technician' || session?.user?.role === 'receptionist' || session?.user?.role === 'pharmacist';
        if (status === 'unauthenticated' || !isAuthorized) {
            router.push('/');
            return;
        }
        if (hospCode) {
            getPatientByGmail();
        }
    }, [session, status, Pemail, hospCode, hospCodeLoading, router, getPatientByGmail]);

    // Other handlers
    const handlePtDate = (e) => { setPatientdate(e.target.value); }

    const PostPatientDate = async () => {
        try {
            const res = await fetch(`/api/PatientDate/${hospCode}/${Pemail}`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ PatientDate: patientDate })
            });
            const details = await res.json();
            const { message, error } = details;
            if (error) { alert(error); } else { alert(message); }
            setPatientdate("");
            getPatientByGmail();
        } catch (error) {
            console.error("Error posting patient date:", error);
        }
    }
    
    const clearPatientDates = async () => {
        try {
            const res = await fetch(`/api/PatientDate/${hospCode}/${Pemail}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            const { message, error } = data;
            if (error) { alert(error); } else { alert(message); }
            getPatientByGmail();
        } catch (error) {
            console.error("Error clearing patient dates:", error);
        }
    }

    const PostCancleStatus = async () => {
        try {
            const res = await fetch(`/api/cancleAppointment/${hospCode}/${Pemail}`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify()
            });
            const details = await res.json();
            const { message, error } = details;
            if (error) { alert(error); } else { alert(message); }
            getPatientByGmail();
        } catch (error) {
            console.error("Error posting cancel status:", error);
        }
    }

    useEffect(() => {
        if (patientInfo?.dob) {
            const Bday = new Date(moment(patientInfo.dob).format('YYYY MM DD'));
            const today = new Date();
            let calculatedAge = today.getFullYear() - Bday.getFullYear();
            const monthDiff = today.getMonth() - Bday.getMonth();
            if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < Bday.getDate())) {
                calculatedAge--;
            }
            setAge(calculatedAge);
        }
    }, [patientInfo?.dob]);

    // --- Conditional Rendering Gates ---
    if (status === "loading" || hospCodeLoading || !patientInfo) {
        return <Loader variant="fullpage" message="Verifying Access…" submessage="Loading patient securely." />;
    }

    if (!hospCode) {
        return null; // Will redirect via useEffect
    }
    
    const isAuthorized = session?.user?.role === 'admin' || session?.user?.role === 'doctor' || session?.user?.role === 'technician' || session?.user?.role === 'receptionist' || session?.user?.role === 'pharmacist';
    if (status === "authenticated" && isAuthorized) {
        const latestPrescriptionPdf = patientInfo.prescriptionPDF?.length > 0 ? patientInfo.prescriptionPDF.at(-1) : null;
        const actionHandlers = { PostCancleStatus, PostPatientDate, clearPatientDates, patientDate, handlePtDate };

        const isDoctorOrAdmin = session?.user?.role === 'doctor' || session?.user?.role === 'admin';

        if (isDoctorOrAdmin) {
            return (
                <div className="min-h-screen bg-white font-sans pb-24">
                  <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 md:mt-10">
                    <h2 className="text-2xl font-bold text-gray-900 mb-6">Patient Dashboard - {patientInfo.name || 'Unknown'}</h2>
                    <div className="flex flex-col gap-6">
                       <ActionButtons status={patientInfo.appointmentStatus} handlers={actionHandlers} email={Pemail} latestPrescriptionPdf={latestPrescriptionPdf} patientDates={patientInfo.patientDates} userRole={session?.user?.role} />
                       
                       {!patientInfo.notRegistered && (
                           <div className="bg-white rounded-[2rem] border border-gray-100 p-2 sm:p-4 shadow-sm">
                               <DocumentUploader 
                                   patientEmail={Pemail}
                                   hospCode={hospCode}
                                   existingDocuments={patientInfo.documents}
                                   onUploadSuccess={getPatientByGmail}
                               />
                           </div>
                       )}
                    </div>
                  </div>
                </div>
            );
        }

        return (
            <div className="min-h-screen bg-white font-sans pb-24">
              <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 md:mt-10">
                <div className="flex flex-col lg:flex-row gap-8">
                  
                  {/* LEFT SIDEBAR - PROFILE (30%) */}
                  <div className="lg:w-[32%] shrink-0">
                    <div className="sticky top-6 space-y-6">
                        
                        {/* Profile Card */}
                        <div className="bg-gray-50/40 border border-gray-100 p-6 sm:p-8 rounded-[2rem] flex flex-col items-center w-full">
                            <div className="relative w-28 h-28 sm:w-32 sm:h-32 mb-4 group">
                                <div className="w-full h-full rounded-full bg-emerald-50 flex items-center justify-center border-4 border-emerald-100 overflow-hidden shadow-md transition-all group-hover:border-emerald-300">
                                    {patientInfo.profilePicture ? (
                                        <Image src={patientInfo.profilePicture} alt={patientInfo.name || 'Patient'} fill className="object-cover" />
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

                            {patientInfo.patientDates?.length > 0 && (
                                <div className="mt-8 pt-6 border-t border-gray-100">
                                    <p className="text-[10px] sm:text-[11px] uppercase font-bold text-gray-400 tracking-wider mb-4">Preferred Reschedule Dates</p>
                                    <div className="flex flex-col gap-3">
                                        {patientInfo.patientDates.map((date, index) => (
                                            <div key={index} className="text-sm text-gray-900 font-bold bg-white px-4 py-2.5 rounded-xl border border-gray-100 shadow-sm flex items-center gap-2">
                                                <Calendar className="w-4 h-4 text-emerald-500"/>
                                                {moment(date).format('DD MMM YYYY')}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                  </div>
                  
                  {/* RIGHT MAIN PANEL (68%) */}
                  <div className="lg:flex-1 lg:min-w-0">
                    {patientInfo.notRegistered ? (
                         <div className="mt-8 flex flex-col items-center text-center p-8 bg-gray-50 border border-gray-100 rounded-3xl">
                             <div className="w-16 h-16 bg-white shadow-sm border border-gray-100 rounded-2xl flex items-center justify-center mb-5 text-emerald-500">
                                 <UserCircle className="w-8 h-8" />
                             </div>
                             <h2 className="text-xl font-bold text-gray-900 mb-2">Unregistered Account</h2>
                             <p className="text-sm text-gray-500 max-w-xs leading-relaxed">This patient is not yet registered. Please complete registration to unlock the dashboard.</p>
                         </div>
                    ) : patientInfo.appointmentStatus ? (
                         <>
                             {/* Next Appointment Card */}
                             {patientInfo.appointmentStatus === 'Approved' && patientInfo.Pdate?.length > 0 && (
                                 <div className="bg-gradient-to-br from-emerald-600 to-emerald-800 rounded-[2rem] p-6 sm:p-8 text-white mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 shadow-md">
                                     <div>
                                         <div className="inline-block border border-emerald-400/30 bg-emerald-700/30 text-emerald-100 font-semibold text-[10px] px-2.5 py-0.5 rounded-full tracking-widest uppercase mb-3 flex items-center gap-2 w-max">
                                             <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full"></span> Confirmed Appointment
                                         </div>
                                         <p className="font-extrabold text-2xl sm:text-3xl tracking-tight filter drop-shadow-sm">{moment(patientInfo.Pdate.at(-1)).format('dddd, MMMM Do YYYY')}</p>
                                     </div>
                                     <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-4 shrink-0 w-full sm:w-auto">
                                        <p className="text-[10px] text-emerald-100 uppercase tracking-wider mb-1 font-bold">Time & Provider</p>
                                        <p className="text-sm font-semibold flex items-center gap-2">
                                            <Clock className="w-4 h-4 text-emerald-300" /> {patientInfo.Ptime?.at(-1) || 'TBD'} 
                                            <span className="text-emerald-300 opacity-50">•</span> 
                                            Dr. {patientInfo.doctors?.[0]?.name || '...'}
                                        </p>
                                     </div>
                                 </div>
                             )}
                             
                             {session?.user?.role !== 'technician' && session?.user?.role !== 'pharmacist' && (
                                 <>
                                     <AppointmentStatus status={patientInfo.appointmentStatus} />
                                     <ActionButtons status={patientInfo.appointmentStatus} handlers={actionHandlers} email={Pemail} latestPrescriptionPdf={latestPrescriptionPdf} patientDates={patientInfo.patientDates} userRole={session?.user?.role} />
                                 </>
                             )}
                         </>
                    ) : (
                         <div className="mt-8 flex flex-col items-center text-center p-8 bg-gray-50 border border-gray-100 rounded-3xl">
                             <div className="text-gray-500">Loading appointment details...</div>
                         </div>
                    )}

                    {session?.user?.role !== 'receptionist' && session?.user?.role !== 'pharmacist' && !patientInfo.notRegistered && (
                        <div>
                            <DocumentUploader 
                                patientEmail={Pemail}
                                hospCode={hospCode}
                                existingDocuments={patientInfo.documents}
                                onUploadSuccess={getPatientByGmail}
                            />
                        </div>
                    )}

                    {session?.user?.role !== 'technician' && session?.user?.role !== 'pharmacist' && !patientInfo.notRegistered && (
                        <div className="mb-6">
                            <GenerateReport patientInfo={patientInfo} isProcessing={false} />
                        </div>
                    )}

                    {session?.user?.role !== 'technician' && patientInfo.Prescription?.length > 0 && (patientInfo.appointmentStatus === 'Approved' || patientInfo.appointmentStatus === 'ALLDONE') && (
                      <div className="bg-gray-50/40 border border-gray-100 p-6 md:p-8 rounded-[2rem] mb-6">
                        <h3 className="text-sm md:text-base font-bold text-gray-900 px-1 border-b border-gray-100 pb-2 md:pb-4 mb-4">Medical Prescriptions</h3>
                        <div className="space-y-6">
                          {patientInfo.Prescription.map((table, tableIndex) => (
                            <div key={tableIndex}>
                              <h4 className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider mb-2 px-1">
                                Prescription Set {patientInfo.Prescription.length - tableIndex}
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
                    
                  </div>
                </div>
              </div>
            </div>
        );
    }
    
    return null; // For unauthorized users
};

export default Dashboard;
