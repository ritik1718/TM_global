'use client';

import React, { useState, useEffect } from 'react';
import { useSession, signIn } from "next-auth/react";
import Image from 'next/image';
import Link from 'next/link';
import { History, UserCircle, MapPin, Phone, Mail, Activity, Calendar, Download, Building, ArrowLeft, Stethoscope, AlertCircle, Edit3, Save, X } from 'lucide-react';
import Loader from '@/components/Loader';
import moment from 'moment';
import { useRouter } from 'next/navigation';
import { cachedFetch } from '@/app/lib/apiCache';

export default function PatientHistoryPage() {
    const router = useRouter();
    const { data: session, status } = useSession();
    const [patientData, setPatientData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [formData, setFormData] = useState({
        name: '', phone: '', gender: '', dob: '', localaddress: '', city: '', state: '', allergy: ''
    });
    const [isEditing, setIsEditing] = useState(false);
    const [editData, setEditData] = useState({});

    useEffect(() => {
        if (status === 'authenticated' && session?.user?.email) {
            fetchPatientHistory(session.user.email);
        } else if (status === 'unauthenticated') {
            setLoading(false);
        }
    }, [status, session]);

    const fetchPatientHistory = async (email) => {
        try {
            setLoading(true);
            const TTL_5MIN = 5 * 60 * 1000;
            const data = await cachedFetch(`/api/Patient/get-AcDetails?email=${encodeURIComponent(email)}`, {}, TTL_5MIN);
            
            if (data && data.exists && data.data) {
                setPatientData(data.data);
            } else {
                setPatientData(null);
            }
        } catch (error) {
            console.error("Error fetching patient history:", error);
            setPatientData(null);
        } finally {
            setLoading(false);
        }
    };

    const handleRegister = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const res = await fetch('/api/Patient/post-AcDetails', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...formData, email: session.user.email, profilePicture: session.user.image })
            });
            const data = await res.json();
            if (res.ok) {
                setPatientData(data.data);
                router.push('/Register');
            } else {
                alert(data.message || 'Error registering');
            }
        } catch (error) {
            console.error(error);
        } finally {
            setSubmitting(false);
        }
    };

    const handleUpdateProfile = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const res = await fetch(`/api/patient/${encodeURIComponent(session.user.email)}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(editData)
            });
            const data = await res.json();
            if (res.ok) {
                setPatientData(data.data);
                setIsEditing(false);
            } else {
                alert(data.message || 'Error updating profile');
            }
        } catch (error) {
            console.error(error);
            alert('Failed to update profile');
        } finally {
            setSubmitting(false);
        }
    };

    const startEditing = () => {
        setEditData({
            name: patientData.name || '',
            phone: patientData.phone || '',
            gender: patientData.gender || '',
            dob: patientData.dob ? patientData.dob.split('T')[0] : '',
            localaddress: patientData.localaddress || '',
            city: patientData.city || '',
            state: patientData.state || '',
            allergy: patientData.allergy || ''
        });
        setIsEditing(true);
    };

    if (status === 'loading' || loading) {
        return <Loader variant="fullpage" message="Loading Medical History..." submessage="Securely retrieving your archived records." />;
    }

    if (status === 'unauthenticated') {
        return (
            <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
                <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100 max-w-md w-full text-center">
                    <UserCircle className="w-16 h-16 text-emerald-500 mx-auto mb-4" />
                    <h2 className="text-2xl font-bold text-gray-900 mb-2">Authentication Required</h2>
                    <p className="text-gray-500 mb-6">Please log in to view your secure medical history.</p>
                    <button 
                        onClick={() => signIn('google')} 
                        className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 px-4 rounded-xl transition-all"
                    >
                        Sign in with Google
                    </button>
                </div>
            </div>
        );
    }

    // If no patient record exists in the DB at all
    if (!patientData) {
        return (
            <div className="min-h-screen bg-gray-50/50 flex flex-col items-center justify-center p-4 py-12">
                <div className="bg-white p-8 rounded-[2rem] shadow-lg shadow-gray-200/50 border border-gray-100 max-w-2xl w-full">
                    <div className="mb-8 text-center">
                        <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center mx-auto mb-4">
                            <UserCircle className="w-8 h-8 text-emerald-500" />
                        </div>
                        <h2 className="text-2xl font-bold text-gray-900 mb-2">Complete Your Profile</h2>
                        <p className="text-gray-500">Please provide your basic details to set up your lifetime medical history account.</p>
                    </div>
                    
                    <form onSubmit={handleRegister} className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">Email Address</label>
                                <input type="email" value={session.user.email} disabled className="w-full px-4 py-3 bg-gray-100 border border-gray-200 rounded-xl text-gray-500 cursor-not-allowed" />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">Full Name <span className="text-red-500">*</span></label>
                                <input type="text" required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all" placeholder="Ramesh Kumar" />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">Phone Number <span className="text-red-500">*</span></label>
                                <input type="tel" required value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all" placeholder="9876543210" />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">Gender <span className="text-red-500">*</span></label>
                                <select required value={formData.gender} onChange={e => setFormData({...formData, gender: e.target.value})} className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all">
                                    <option value="">Select Gender</option>
                                    <option value="Male">Male</option>
                                    <option value="Female">Female</option>
                                    <option value="Other">Other</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">Date of Birth <span className="text-red-500">*</span></label>
                                <input type="date" required value={formData.dob} onChange={e => setFormData({...formData, dob: e.target.value})} className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all" />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">Allergies (Optional)</label>
                                <input type="text" value={formData.allergy} onChange={e => setFormData({...formData, allergy: e.target.value})} className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all" placeholder="e.g. Dust, Pollen, Peanuts" />
                            </div>
                            <div className="md:col-span-2">
                                <label className="block text-sm font-bold text-gray-700 mb-2">Street Address <span className="text-red-500">*</span></label>
                                <input type="text" required value={formData.localaddress} onChange={e => setFormData({...formData, localaddress: e.target.value})} className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all" placeholder="Sector 14, MG Road" />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">City <span className="text-red-500">*</span></label>
                                <input type="text" required value={formData.city} onChange={e => setFormData({...formData, city: e.target.value})} className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all" placeholder="New Delhi" />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">State <span className="text-red-500">*</span></label>
                                <input type="text" required value={formData.state} onChange={e => setFormData({...formData, state: e.target.value})} className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all" placeholder="Delhi" />
                            </div>
                        </div>
                        
                        <div className="pt-4 border-t border-gray-100 flex gap-4">
                            <button type="submit" disabled={submitting} className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3.5 px-6 rounded-xl transition-all shadow-md shadow-emerald-200 disabled:opacity-50">
                                {submitting ? 'Creating Profile...' : 'Create Profile'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#FDFDFD] pb-24 font-sans">
            {/* Header section */}
            <div className="bg-white/80 backdrop-blur-xl border-b border-gray-100 sticky top-0 z-30">
                <div className="max-w-7xl mx-auto px-4 sm:px-8 py-5 sm:py-7">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                            <div className="bg-emerald-600 shadow-lg shadow-emerald-200 p-3 rounded-[1.2rem] text-white rotate-3">
                                <History size={28} />
                            </div>
                            <div>
                                <h1 className="text-2xl sm:text-3xl font-black text-gray-900 leading-none tracking-tight">Medical History</h1>
                                <p className="text-[10px] font-black text-emerald-600 uppercase tracking-[0.2em] mt-1.5">Lifetime Records</p>
                            </div>
                        </div>
                        <Link href="/Dashboard" className="inline-flex items-center text-sm font-bold text-gray-500 hover:text-emerald-600 transition-colors">
                            <ArrowLeft size={16} className="mr-1" /> Back to Dashboard
                        </Link>
                    </div>
                </div>
            </div>

            <main className="max-w-7xl mx-auto px-4 sm:px-8 pt-8 md:pt-12">
                <div className="flex flex-col lg:flex-row gap-8">
                    
                    {/* Left Column: Fixed Profile Info */}
                    <div className="w-full lg:w-80 shrink-0">
                        <div className="relative bg-white border border-gray-100 rounded-[2rem] p-6 sm:p-8 shadow-sm lg:sticky lg:top-36">
                            {isEditing ? (
                                <form onSubmit={handleUpdateProfile} className="w-full">
                                    <div className="flex justify-between items-center mb-6">
                                        <h3 className="font-bold text-gray-900">Edit Profile</h3>
                                        <button type="button" onClick={() => setIsEditing(false)} className="text-gray-400 hover:text-gray-600">
                                            <X className="w-5 h-5" />
                                        </button>
                                    </div>
                                    <div className="space-y-4">
                                        <div>
                                            <label className="text-xs font-bold text-gray-500 uppercase">Full Name</label>
                                            <input required type="text" value={editData.name} onChange={e => setEditData({...editData, name: e.target.value})} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm outline-none focus:border-emerald-500" />
                                        </div>
                                        <div>
                                            <label className="text-xs font-bold text-gray-500 uppercase">Phone</label>
                                            <input required type="tel" value={editData.phone} onChange={e => setEditData({...editData, phone: e.target.value})} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm outline-none focus:border-emerald-500" />
                                        </div>
                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="text-xs font-bold text-gray-500 uppercase">Gender</label>
                                                <select required value={editData.gender} onChange={e => setEditData({...editData, gender: e.target.value})} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm outline-none focus:border-emerald-500">
                                                    <option value="Male">Male</option>
                                                    <option value="Female">Female</option>
                                                    <option value="Other">Other</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="text-xs font-bold text-gray-500 uppercase">DOB</label>
                                                <input required type="date" value={editData.dob} onChange={e => setEditData({...editData, dob: e.target.value})} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm outline-none focus:border-emerald-500" />
                                            </div>
                                        </div>
                                        <div>
                                            <label className="text-xs font-bold text-gray-500 uppercase">Address</label>
                                            <input required type="text" value={editData.localaddress} onChange={e => setEditData({...editData, localaddress: e.target.value})} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm outline-none focus:border-emerald-500" />
                                        </div>
                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="text-xs font-bold text-gray-500 uppercase">City</label>
                                                <input required type="text" value={editData.city} onChange={e => setEditData({...editData, city: e.target.value})} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm outline-none focus:border-emerald-500" />
                                            </div>
                                            <div>
                                                <label className="text-xs font-bold text-gray-500 uppercase">State</label>
                                                <input required type="text" value={editData.state} onChange={e => setEditData({...editData, state: e.target.value})} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm outline-none focus:border-emerald-500" />
                                            </div>
                                        </div>
                                        <div>
                                            <label className="text-xs font-bold text-gray-500 uppercase">Allergies</label>
                                            <input type="text" value={editData.allergy} onChange={e => setEditData({...editData, allergy: e.target.value})} className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm outline-none focus:border-emerald-500" />
                                        </div>
                                        <button type="submit" disabled={submitting} className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 rounded-lg transition-all mt-4">
                                            <Save className="w-4 h-4" /> {submitting ? 'Saving...' : 'Save Profile'}
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <>
                                    <button onClick={startEditing} className="absolute top-4 right-4 sm:top-6 sm:right-6 p-2 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 rounded-full transition-colors" title="Edit Profile">
                                        <Edit3 className="w-4 h-4" />
                                    </button>
                                    <div className="flex flex-col items-center mb-6">
                                        <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full overflow-hidden border-4 border-emerald-50 shadow-md mb-4 bg-gray-100">
                                            <Image 
                                                src={patientData.profilePicture || session.user.image || `https://ui-avatars.com/api/?name=${encodeURIComponent(patientData.name)}&background=019863&color=fff`} 
                                                alt={patientData.name} 
                                                width={128} 
                                                height={128} 
                                                className="w-full h-full object-cover"
                                            />
                                        </div>
                                        <h2 className="text-xl font-extrabold text-gray-900 text-center">{patientData.name}</h2>
                                        <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mt-1">{patientData.gender} • {patientData.dob ? new Date(patientData.dob).getFullYear() : 'N/A'}</p>
                                    </div>

                                    <div className="space-y-4 w-full">
                                        <div className="flex items-start gap-3">
                                            <Mail className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                                            <div>
                                                <p className="text-[10px] uppercase font-bold text-gray-400">Email Address</p>
                                                <p className="text-sm font-semibold text-gray-800 break-all">{patientData.email}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-start gap-3">
                                            <Phone className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                                            <div>
                                                <p className="text-[10px] uppercase font-bold text-gray-400">Phone</p>
                                                <p className="text-sm font-semibold text-gray-800">{patientData.phone}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-start gap-3">
                                            <MapPin className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                                            <div>
                                                <p className="text-[10px] uppercase font-bold text-gray-400">Location</p>
                                                <p className="text-sm font-semibold text-gray-800 capitalize">{patientData.city}, {patientData.state}</p>
                                                <p className="text-xs text-gray-500 mt-0.5">{patientData.localaddress}</p>
                                            </div>
                                        </div>
                                        {patientData.allergy && (
                                            <div className="flex items-start gap-3 pt-4 border-t border-gray-100">
                                                <Activity className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                                                <div>
                                                    <p className="text-[10px] uppercase font-bold text-red-400">Known Allergies</p>
                                                    <p className="text-sm font-semibold text-red-700">{patientData.allergy}</p>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    </div>

                    {/* Right Column: Appointment History List */}
                    <div className="flex-1 space-y-6">
                        <div className="flex items-center justify-between mb-2">
                            <h3 className="text-lg font-bold text-gray-900">Archived Appointments</h3>
                            <span className="px-3 py-1 bg-gray-100 text-gray-600 font-bold text-xs rounded-full">{patientData.appointInfo ? patientData.appointInfo.length : 0} Records</span>
                        </div>

                        {(!patientData.appointInfo || patientData.appointInfo.length === 0) ? (
                            <div className="bg-white border border-gray-100 rounded-[2rem] p-10 text-center shadow-sm">
                                <History className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                                <h3 className="text-lg font-bold text-gray-900 mb-2">No Appointments Yet</h3>
                                <p className="text-gray-500 text-sm">Once an appointment is finalized by a hospital, it will appear here.</p>
                            </div>
                        ) : (
                            patientData.appointInfo.slice().reverse().map((appt, index) => (
                            <div key={index} className="bg-white border border-gray-100 rounded-[2rem] p-6 sm:p-8 shadow-sm hover:shadow-md transition-shadow group">
                                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6 pb-6 border-b border-gray-100">
                                    <div>
                                        <div className="flex items-center gap-2 mb-1.5">
                                            <Building className="w-4 h-4 text-gray-400" />
                                            <span className="text-sm font-bold text-emerald-600 tracking-wide uppercase">{appt.hospitalName}</span>
                                            <span className="text-xs text-gray-400 font-medium ml-1">({appt.HospCode})</span>
                                        </div>
                                        <h4 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                                            <Stethoscope className="w-5 h-5 text-gray-400" />
                                            {appt.doctorName}
                                        </h4>
                                    </div>
                                    <div className="flex items-center gap-2 bg-gray-50 px-4 py-2 rounded-xl shrink-0">
                                        <Calendar className="w-4 h-4 text-emerald-500" />
                                        <span className="text-sm font-bold text-gray-700">
                                            {appt.date ? moment(appt.date).format('DD MMM YYYY') : 'Unknown Date'}
                                        </span>
                                    </div>
                                </div>

                                {/* Documents & Prescriptions Section */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                    
                                    {/* Prescription Files */}
                                    {appt.prescriptionPDF && appt.prescriptionPDF.length > 0 && (
                                        <div>
                                            <h5 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Prescription Documents</h5>
                                            <div className="space-y-2">
                                                {appt.prescriptionPDF.map((pdf, idx) => (
                                                    <a 
                                                        key={idx} 
                                                        href={pdf} 
                                                        target="_blank" 
                                                        rel="noopener noreferrer"
                                                        className="flex items-center justify-between p-3 rounded-xl border border-gray-100 bg-gray-50 hover:bg-emerald-50 hover:border-emerald-200 transition-colors"
                                                    >
                                                        <span className="text-sm font-semibold text-gray-700 truncate">Prescription_{idx + 1}.pdf</span>
                                                        <Download className="w-4 h-4 text-emerald-600 shrink-0" />
                                                    </a>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* Medical Documents */}
                                    {appt.documents && appt.documents.length > 0 && (
                                        <div>
                                            <h5 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Medical Documents</h5>
                                            <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
                                                {appt.documents.map((doc, idx) => (
                                                    <a 
                                                        key={idx} 
                                                        href={doc.imageUrl} 
                                                        target="_blank" 
                                                        rel="noopener noreferrer"
                                                        className="relative w-16 h-16 rounded-xl overflow-hidden border border-gray-200 shrink-0 group/doc"
                                                    >
                                                        <Image src={doc.imageUrl} alt="Medical Document" fill className="object-cover transition-transform group-hover/doc:scale-110" />
                                                    </a>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* Empty State when no files */}
                                    {(!appt.prescriptionPDF || appt.prescriptionPDF.length === 0) && (!appt.documents || appt.documents.length === 0) && (
                                        <div className="col-span-1 sm:col-span-2 flex items-center gap-2 p-4 bg-gray-50 rounded-xl border border-dashed border-gray-200">
                                            <AlertCircle className="w-5 h-5 text-gray-400" />
                                            <span className="text-sm text-gray-500 font-medium">No documents or prescriptions attached to this visit.</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )))}
                    </div>

                </div>
            </main>
        </div>
    );
}
