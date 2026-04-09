'use client'
import React from 'react';
import { useSession, signIn } from "next-auth/react"
import { useState, useEffect } from 'react'
import Image from 'next/image'
import moment from 'moment'
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
// Importing necessary icons from lucide-react
import { Calendar, XCircle, FileClock, History, Check, Pencil, Download, Ban, CalendarPlus, CalendarX2 } from 'lucide-react';
import GenerateReport from '@/components/generateReport';
import { useHospCode } from '@/app/lib/hooks/useHospCode';

// --- Reusable Appointment Status Component ---
const AppointmentStatus = ({ status }) => {
    const steps = ['Not Approved', 'Approved', 'ALLDONE'];
    const isCanceled = status === 'CANCELED';
    let currentIndex = steps.indexOf(status);

    if (isCanceled) currentIndex = -1;

    const statusConfig = {
        'Not Approved': { icon: <FileClock className="w-5 h-5" />, text: "Pending doctor's approval." },
        'Approved': { icon: <Calendar className="w-5 h-5" />, text: "Your appointment is confirmed." },
        'ALLDONE': { icon: <Check className="w-5 h-5" />, text: "Appointment completed." },
        'CANCELED': { icon: <Ban className="w-5 h-5" />, text: "This appointment has been canceled." }
    };
    const currentStatusInfo = statusConfig[status];

    return (
        <div className="bg-white rounded-xl p-4 md:p-6 shadow-sm">
            <h2 className="text-lg font-bold mb-4">Appointment Status</h2>
            <div className="relative flex items-center justify-between w-full mb-4">
                <div className="absolute left-0 top-1/2 w-full h-1 bg-gray-200 transform -translate-y-1/2"></div>
                {steps.map((step, index) => {
                    const isCompleted = !isCanceled && index < currentIndex;
                    const isCurrent = !isCanceled && index === currentIndex;
                    let bgColor = isCompleted ? 'bg-green-500' : isCurrent ? 'bg-blue-500' : 'bg-gray-300';
                    return (
                        <div key={step} className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center ${bgColor}`}>
                           <div className="w-3 h-3 bg-white rounded-full"></div>
                        </div>
                    );
                })}
            </div>
            <div className="flex justify-between text-xs text-gray-500 mb-6">
                {steps.map(step => <span key={step} className="w-1/3 text-center">{step}</span>)}
            </div>
            {currentStatusInfo && (
                <div className={`flex items-center gap-3 p-4 rounded-lg ${isCanceled ? 'bg-red-50 text-red-700' : 'bg-blue-50 text-blue-700'}`}>
                    {currentStatusInfo.icon}
                    <p className="font-medium">{currentStatusInfo.text}</p>
                </div>
            )}
        </div>
    );
};

// --- Reusable Action Buttons Component ---
const ActionButtons = ({ status, handlers, email, latestPrescriptionPdf, patientDates }) => {
    // Destructure all handlers, including the new bookFollowUp
    const { PostCancleStatus, PostPatientDate, clearPatientDates, patientDate, handlePtDate, bookFollowUp } = handlers;
    
    return (
        <div className="bg-white rounded-xl p-4 md:p-6 shadow-sm">
             <h2 className="text-lg font-bold mb-4">Actions</h2>
            <div className="flex flex-col sm:flex-row flex-wrap gap-3">
                <Link href={`/editCustomer/${email}`} className="flex-1 sm:flex-none">
                    <button className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-gray-100 text-gray-800 font-semibold hover:bg-gray-200 transition-colors">
                        <Pencil size={16} /> Edit Profile
                    </button>
                </Link>
                {status === 'Approved' && (
                    <button onClick={PostCancleStatus} className="w-full sm:w-auto flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-red-100 text-red-700 font-semibold hover:bg-red-200 transition-colors">
                        <XCircle size={16} /> Cancel Appointment
                    </button>
                )}
                {(status === 'Approved' || status === 'CANCELED' || status === 'Not Approved') && (
                    <div className="w-full sm:w-auto flex-1 sm:flex-none flex flex-col gap-2">
                         <button onClick={PostPatientDate} className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-blue-100 text-blue-700 font-semibold hover:bg-blue-200 transition-colors">
                            <CalendarPlus size={16} /> Request Reschedule
                        </button>
                        <input type="date" onChange={handlePtDate} value={patientDate} className="w-full px-4 py-2 rounded-lg bg-gray-100 border-gray-300 border"/>
                    </div>
                )}
                {patientDates?.length > 0 && (
                       <button onClick={clearPatientDates} className="w-full sm:w-auto flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-red-100 text-red-700 font-semibold hover:bg-red-200 transition-colors">
                            <CalendarX2 size={16} /> Clear Preferred Dates
                       </button>
                )}
                {status === 'ALLDONE' && (
                       // --- MODIFICATION: onClick handler is now bookFollowUp ---
                       <button onClick={bookFollowUp} className="w-full sm:w-auto flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-green-100 text-green-700 font-semibold hover:bg-green-200 transition-colors">
                            <History size={16} /> Book Follow-up
                       </button>
                )}
                {latestPrescriptionPdf && (
                       <a href={latestPrescriptionPdf} target="_blank" rel="noopener noreferrer" className="w-full sm:w-auto flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-indigo-100 text-indigo-700 font-semibold hover:bg-indigo-200 transition-colors">
                            <Download size={16} /> View Prescription
                       </a>
                )}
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
    patientDates: [], prescriptionPDF: [], doctors: []
  });
  const [age, setAge] = useState("");
  const [patientDate, setPatientdate] = useState("");
  const [doctorInfo, setDoctorInfo] = useState(null);
  const [accessCodes, setAccessCodes] = useState([]);

  const Pemail = session?.user?.email; // Use session email directly

  // Check hospital selection
  useEffect(() => {
    if (status === 'loading' || hospCodeLoading) return;
    if (!hospCode && status === 'authenticated') {
      router.push('/hospitals');
    }
  }, [hospCode, hospCodeLoading, status, router]);

  const handlePtDate = (e) => {
    setPatientdate(e.target.value);
  }

  const PostPatientDate = async () => {
    try {
      const res = await fetch(`/api/PatientDate/${hospCode}/${Pemail}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ PatientDate: patientDate })
      });
      const details = await res.json();
      if (details.error) { alert(details.error) } else { alert(details.message); }
      setPatientdate("");
      refresh();
    } catch (error) { console.error("Error posting patient date:", error); }
  }

  const clearPatientDates = async () => {
    try {
      const res = await fetch(`/api/PatientDate/${hospCode}/${Pemail}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.error) { alert(data.error); } else { alert(data.message); }
      refresh();
    } catch (error) { console.error("Error clearing patient dates:", error); }
  }

  const PostCancleStatus = async () => {
    try {
      const res = await fetch(`/api/cancleAppointment/${hospCode}/${Pemail}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
      });
      const details = await res.json();
      if (details.error) { alert(details.error) } else { alert(details.message); }
      refresh();
    } catch (error) { console.error("Error posting cancel status:", error); }
  }

  // --- NEW FUNCTION for booking a follow-up ---
  const bookFollowUp = async () => {
    try {
        const res = await fetch(`/api/Not-Approved-Post/${hospCode}/${Pemail}`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({}) // Sending an empty body as the action is in the URL
        });
        const details = await res.json();
        if (details.error) {
            alert(details.error);
        } else {
            alert(details.message || "Follow-up requested successfully! Your appointment is now pending approval.");
        }
        refresh(); // Refresh to show the new "Not Approved" status
    } catch (error) {
        console.error("Error booking follow-up:", error);
        alert("An error occurred while booking the follow-up.");
    }
  }

  const getPatientByGmail = async () => {
    try {
      const patientRes = await fetch(`/api/${hospCode}/${Pemail}`);
      const patientData = await patientRes.json();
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
        // We no longer need an extra fetch since the backend organically deep-populates all assigned doctors
      } else {
        setPatientInfo({ notRegistered: true });
      }
    } catch (error) { console.error("Error fetching patient data:", error); }
  }
  
  const fetchAccessCodes = async () => {
    try {
        const response = await fetch('/api/invitations/patient-codes');
        if (response.ok) {
            const data = await response.json();
            setAccessCodes(data.data || []);
        }
    } catch (error) {
        console.error("Error fetching access codes:", error);
    }
  }

  const refresh = () => {
    if (status === "authenticated" && Pemail && hospCode) {
      getPatientByGmail();
      fetchAccessCodes();
    }
  }

  const calculateAge = (dob) => {
    setAge(moment().diff(moment(dob), 'years'));
  }

  useEffect(() => {
    if (status === "authenticated" && Pemail && hospCode) {
      getPatientByGmail();
      fetchAccessCodes();
    }
  }, [status, Pemail, hospCode]);

  useEffect(() => {
    if (patientInfo.dob) calculateAge(patientInfo.dob);
  }, [patientInfo.dob]);

  if (status === "loading" || hospCodeLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#019863] mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (status === "unauthenticated") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <button 
          onClick={() => signIn()} 
          className="px-6 py-3 bg-[#019863] text-white rounded-lg hover:bg-[#017a4f] transition-colors"
        >
          Sign In
        </button>
      </div>
    );
  }

  if (!hospCode) {
    return null; // Will redirect via useEffect
  }
  
  const latestPrescriptionPdf = patientInfo.prescriptionPDF?.length > 0 ? patientInfo.prescriptionPDF.at(-1) : null;
  // --- MODIFICATION: Added bookFollowUp to handlers ---
  const actionHandlers = { PostCancleStatus, PostPatientDate, clearPatientDates, patientDate, handlePtDate, bookFollowUp };

  return (
    <div className="min-h-screen bg-gray-50 font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white rounded-xl p-6 shadow-sm text-center">
              {patientInfo.profilePicture ? (
                <>
                  <Image src={patientInfo.profilePicture} alt={patientInfo.name} width={128} height={128} className="rounded-full object-cover mx-auto"/>
                  <h2 className="mt-4 text-xl font-bold text-gray-900">{patientInfo.name}</h2>
                  <p className="text-sm text-gray-600">Age: {age} &bull; Gender: {patientInfo.gender}</p>
                </>
              ) : <div className="text-gray-500">Loading profile...</div>}
            </div>
            <div className="bg-white rounded-xl p-6 shadow-sm">
                <h3 className="text-lg font-bold mb-4">Patient Details</h3>
                <div className="space-y-2 text-sm text-gray-700 break-words">
                  <p><strong>Email:</strong> {patientInfo.email}</p>
                  <p><strong>Phone:</strong> {patientInfo.phone}</p>
                  <p><strong>Address:</strong> {`${patientInfo.localaddress || ''}, ${patientInfo.city || ''}, ${patientInfo.state || ''}`}</p>
                  <p><strong>Allergy:</strong> {patientInfo.allergy || 'None'}</p>
                  <p><strong>Assigned Doctors:</strong> {
                      patientInfo.doctors && patientInfo.doctors.length > 0 
                        ? patientInfo.doctors.map(d => `Dr. ${d.name}`).join(' | ') 
                        : 'N/A'
                  }</p>
                   {patientInfo.patientDates?.length > 0 && (
                     <div>
                        <strong>Preferred Reschedule Dates:</strong>
                        <ul className="list-disc list-inside ml-2">
                         {patientInfo.patientDates.map((date, index) => <li key={index}>{moment(date).format('DD MMM YYYY')}</li>)}
                        </ul>
                     </div>
                   )}
                </div>
            </div>
          </div>
          
          <div className="lg:col-span-8 space-y-6">
            {patientInfo.notRegistered ? (
                 <div className="bg-white rounded-xl p-6 shadow-sm text-center">
                   <h2 className="text-xl font-bold text-gray-800">Welcome!</h2>
                   <p className="text-gray-600 mt-2">You are not yet registered as a patient. Please register to book an appointment.</p>
                 </div>
            ) : (patientInfo.appointmentStatus === 'Approved' || patientInfo.appointmentStatus === 'ALLDONE') ? (
                 <>
                     {patientInfo.appointmentStatus === 'Approved' && DRdates.date.length > 0 && (
                         <div className="bg-white rounded-xl p-4 md:p-6 shadow-sm">
                             <h2 className="text-lg font-bold mb-4">Confirmed Appointment</h2>
                             <div className="flex items-center gap-4 bg-green-50 p-4 rounded-lg">
                                 <Calendar className="w-8 h-8 text-green-600 flex-shrink-0" />
                                 <div>
                                     <p className="font-bold text-gray-800">{moment(DRdates.date.at(-1)).format('dddd, MMMM Do YYYY')}</p>
                                     <p className="text-gray-600">At {DRdates.time.at(-1)} with Dr. {patientInfo.doctors?.[0]?.name || '...'}</p>
                                 </div>
                             </div>
                         </div>
                     )}
                     <AppointmentStatus status={patientInfo.appointmentStatus} />
                     <ActionButtons status={patientInfo.appointmentStatus} handlers={actionHandlers} email={Pemail} latestPrescriptionPdf={latestPrescriptionPdf} patientDates={patientInfo.patientDates} />
                     <GenerateReport 
                         patientInfo={patientInfo} 
                         isProcessing={false}
                     />
                 </>
            ) : (
                <div className="bg-white rounded-xl p-6 shadow-sm text-center">
                    <FileClock className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                    <h2 className="text-xl font-bold text-gray-800">Waiting For Approval</h2>
                    <p className="text-gray-600 mt-2">
                        Your current appointment status is: {patientInfo.appointmentStatus}. 
                        More options will become available once your appointment is approved.
                    </p>
                </div>
            )}

            {DRdates.prescription?.length > 0 && (patientInfo.appointmentStatus === 'Approved' || patientInfo.appointmentStatus === 'ALLDONE') && (
              <div className="bg-white rounded-xl p-4 md:p-6 shadow-sm">
                <h2 className="text-lg font-bold mb-4 text-gray-900">All Prescriptions</h2>
                <div className="space-y-6">
                  {DRdates.prescription.map((table, tableIndex) => (
                    <div key={tableIndex} className="border-t pt-4">
                      <h3 className="text-md font-bold mb-3 text-gray-800">Prescription Set {DRdates.prescription.length - tableIndex}</h3>
                      <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200">
                          <thead className="bg-gray-50">
                            <tr>
                              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Medicine</th>
                              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Dose</th>
                              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Frequency</th>
                            </tr>
                          </thead>
                          <tbody className="bg-white divide-y divide-gray-200">
                            {Array.isArray(table) && table.map((item, itemIndex) => (
                              <tr key={itemIndex}>
                                <td className="px-4 py-3 text-sm text-gray-900">{item.medicine}</td>
                                <td className="px-4 py-3 text-sm text-gray-500">{item.dose}</td>
                                <td className="px-4 py-3 text-sm text-gray-500">{item.frequency}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!patientInfo.notRegistered && accessCodes.length > 0 && (
                <div className="bg-white rounded-xl p-4 md:p-6 shadow-sm border border-indigo-50 mt-6">
                    <h2 className="text-lg font-bold mb-4 text-gray-900 flex items-center gap-2">
                        <span className="w-2 h-6 bg-indigo-500 rounded-full"></span> Secure Access Codes
                    </h2>
                    <p className="text-sm text-gray-500 mb-6">
                        Provide these codes to other doctors or hospitals so they can securely access your unified medical profile.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {accessCodes.map((codeItem) => (
                            <div key={codeItem._id} className="border border-gray-100 rounded-xl p-5 bg-gradient-to-br from-indigo-50 to-white shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] relative overflow-hidden group">
                                <div className="absolute top-0 right-0 p-3 opacity-20 group-hover:opacity-100 transition-opacity">
                                    {codeItem.status === 'pending' ? (
                                        <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" title="Pending"></div>
                                    ) : (
                                        <div className="w-2 h-2 rounded-full bg-emerald-400" title="Accepted/Finalized"></div>
                                    )}
                                </div>
                                <p className="text-xs font-bold text-indigo-400 uppercase tracking-wider mb-1">Passcode</p>
                                <p className="text-2xl font-mono text-gray-900 font-extrabold tracking-widest mb-3">{codeItem.invitationCode}</p>
                                <div className="space-y-1">
                                    <p className="text-xs text-gray-500"><strong>Target Hub:</strong> <span className="text-gray-700">{codeItem.toHospCode}</span></p>
                                    <p className="text-xs text-gray-500"><strong>Target Provider:</strong> <span className="text-gray-700">{codeItem.toDoctorEmail.split('@')[0]}</span></p>
                                    <p className="text-[10px] text-gray-400 mt-2 font-medium bg-white w-max px-2 py-0.5 rounded border border-gray-100 border-dashed">
                                        State: {codeItem.status.toUpperCase()}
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
    </div>
  );
};

export default Dashboard;
