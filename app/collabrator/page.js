'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { toast } from 'react-toastify';
import { useRouter } from 'next/navigation';
import {
    Search, Loader as Spinner, Copy, CheckCircle, XCircle,
    Clock, Share2, PlusCircle, Building2, UserCircle,
    ChevronRight, ArrowRight, Activity, ShieldCheck
} from 'lucide-react';
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import Sidebar from '@/components/AdminSidebar';
import AppLoader from '@/components/Loader';

const CollaboratorContent = () => {
    const { data: session } = useSession();
    const { hospCode, loading: hospCodeLoading } = useHospCode();

    // UI State
    const [activeTab, setActiveTab] = useState('generate'); // 'generate', 'pending', 'sent'

    const [searchHospCode, setSearchHospCode] = useState('');
    const [selectedHospital, setSelectedHospital] = useState(null);
    const [myHospital, setMyHospital] = useState(null);
    const [doctors, setDoctors] = useState([]);
    const [patients, setPatients] = useState([]);
    const [selectedDoctor, setSelectedDoctor] = useState('');
    const [selectedPatient, setSelectedPatient] = useState('');
    const [searchingHosp, setSearchingHosp] = useState(false);

    const [generatedSuccess, setGeneratedSuccess] = useState(false);
    const [generatingCode, setGeneratingCode] = useState(false);

    // Strict Code Verification States (Inbox)
    const [verifyCode, setVerifyCode] = useState('');
    const [verifying, setVerifying] = useState(false);
    const [verifiedInvite, setVerifiedInvite] = useState(null);

    const [sentInvites, setSentInvites] = useState([]);
    const [loadingSentInvites, setLoadingSentInvites] = useState(false);

    // Initial load effects
    useEffect(() => {
        if (hospCode && !myHospital) {
            loadMyHospital(hospCode);
            fetchMyPatients(hospCode);
            fetchSentInvites();
        }
    }, [hospCode]);

    const verifyInvitationCode = async () => {
        if (!verifyCode.trim()) {
            toast.warning('Please enter an access code');
            return;
        }

        setVerifying(true);
        setVerifiedInvite(null);
        try {
            const response = await fetch(`/api/invitations/${verifyCode.trim()}`);
            const data = await response.json();

            if (response.ok) {
                setVerifiedInvite(data.data);
                toast.success('Patient record found!');
            } else {
                toast.error(data.message || 'Invalid or expired code');
            }
        } catch (error) {
            console.error('Error verifying code:', error);
            toast.error('Could not verify access code');
        } finally {
            setVerifying(false);
        }
    };

    const fetchSentInvites = async () => {
        setLoadingSentInvites(true);
        try {
            const response = await fetch('/api/invitations/sent');
            if (response.ok) {
                const data = await response.json();
                setSentInvites(data.data || []);
            }
        } catch (error) {
            console.error('Error fetching sent invites:', error);
        } finally {
            setLoadingSentInvites(false);
        }
    };

    const loadMyHospital = async (code) => {
        try {
            const response = await fetch(`/api/hospitals/${code}`);
            if (response.ok) {
                const data = await response.json();
                setMyHospital(data.data || data);
            }
        } catch (error) {
            console.error('Error loading my hospital:', error);
        }
    };

    const fetchMyPatients = async (code) => {
        if (!session?.user?.email) return;

        try {
            const response = await fetch(
                `/api/get-patients?HospCode=${code}&doctorEmail=${encodeURIComponent(session.user.email)}`
            );
            if (response.ok) {
                const data = await response.json();
                setPatients(Array.isArray(data.data) ? data.data : []);
            }
        } catch (error) {
            console.error('Error fetching patients:', error);
        }
    };

    const searchHospital = async (code) => {
        if (!code.trim()) {
            setSelectedHospital(null);
            setDoctors([]);
            setSelectedDoctor('');
            return;
        }

        setSearchingHosp(true);
        try {
            const response = await fetch(`/api/hospitals/${code}`);
            if (!response.ok) {
                toast.error('Hospital not found');
                setSelectedHospital(null);
                setDoctors([]);
                return;
            }

            const data = await response.json();
            setSelectedHospital(data.data || data);
            await fetchDoctors(code);
            toast.success('Hospital found');
        } catch (error) {
            console.error('Error searching hospital:', error);
            toast.error('Error searching hospital');
            setSelectedHospital(null);
        } finally {
            setSearchingHosp(false);
        }
    };

    const fetchDoctors = async (code) => {
        try {
            const response = await fetch(`/api/get-doctors/${code}`);
            if (!response.ok) {
                setDoctors([]);
                return;
            }
            const data = await response.json();
            setDoctors(Array.isArray(data) ? data : data.doctors || []);
        } catch (error) {
            console.error('Error fetching doctors:', error);
            setDoctors([]);
        }
    };

    const generateInvitation = async () => {
        if (!searchHospCode.trim() || !selectedDoctor || !selectedPatient) {
            toast.warning('Please select hospital, doctor, and patient');
            return;
        }

        setGeneratingCode(true);
        try {
            const response = await fetch('/api/invitations/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    toHospCode: searchHospCode,
                    toDoctorEmail: selectedDoctor,
                    patientId: selectedPatient
                })
            });

            if (!response.ok) {
                const error = await response.json();
                toast.error(error.message || 'Failed to generate code');
                return;
            }

            setGeneratedSuccess(true);
            toast.success('Patient Handshake Initiated Securley!');
            fetchSentInvites(); // Refresh sent history
        } catch (error) {
            console.error('Error generating invitation:', error);
            toast.error('Error generating invitation');
        } finally {
            setGeneratingCode(false);
        }
    };

    const acceptInvitation = async (code) => {
        try {
            const response = await fetch(`/api/invitations/${code}/accept`, {
                method: 'POST'
            });

            if (!response.ok) {
                const error = await response.json();
                toast.error(error.message || 'Failed to accept invitation');
                return;
            }

            toast.success('Invitation accepted! Patient mapped to your profile.');
            setVerifiedInvite(null);
            setVerifyCode('');
        } catch (error) {
            console.error('Error accepting invitation:', error);
            toast.error('Error accepting invitation');
        }
    };

    const rejectInvitation = async (code) => {
        try {
            const response = await fetch(`/api/invitations/${code}/reject`, {
                method: 'POST'
            });

            if (!response.ok) {
                const error = await response.json();
                toast.error(error.message || 'Failed to reject invitation');
                return;
            }

            toast.success('Invitation rejected.');
            setVerifiedInvite(null);
            setVerifyCode('');
        } catch (error) {
            console.error('Error rejecting invitation:', error);
            toast.error('Error rejecting invitation');
        }
    };

    // UI Helpers
    const getStatusBadge = (status) => {
        switch (status) {
            case 'pending':
                return <span className="bg-amber-100 text-amber-700 px-3 py-1 rounded-full text-xs font-bold border border-amber-200">Pending</span>;
            case 'accepted':
                return <span className="bg-green-100 text-green-700 px-3 py-1 rounded-full text-xs font-bold border border-green-200">Accepted</span>;
            case 'rejected':
                return <span className="bg-red-100 text-red-700 px-3 py-1 rounded-full text-xs font-bold border border-red-200">Rejected</span>;
            default:
                return <span className="bg-gray-100 text-gray-700 px-3 py-1 rounded-full text-xs font-bold border border-gray-200">{status}</span>;
        }
    };

    if (hospCodeLoading) {
        return (
            <div className="flex-1 p-6 flex justify-center items-center">
                <Spinner size={32} className="animate-spin text-[#019863]" />
            </div>
        );
    }

    return (
        <div className="pb-16 font-sans">
            {/* Header section with abstract background */}
            <div className="relative bg-white border-b border-gray-200 overflow-hidden">
                <div className="absolute top-0 right-0 -translate-y-12 translate-x-1/3">
                    <div className="w-[600px] h-[600px] bg-gradient-to-tr from-green-50 to-emerald-50 rounded-full blur-3xl opacity-50"></div>
                </div>

                <div className="max-w-6xl mx-auto px-6 py-12 relative z-10">
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                        <div>
                            <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight mb-3">
                                Time Network
                            </h1>
                            <p className="text-slate-500 text-lg max-w-xl">
                                Securely share and receive patient profiles across the medical ecosystem using encrypted handshakes.
                            </p>
                        </div>
                        {myHospital && (
                            <div className="flex items-center gap-4 bg-white/60 px-6 py-4 rounded-2xl border border-green-100/60 shadow-sm backdrop-blur-md">
                                <div className="h-12 w-12 rounded-xl bg-green-50 text-green-600 flex items-center justify-center">
                                    <Building2 size={24} />
                                </div>
                                <div>
                                    <p className="text-xs font-bold text-green-500 uppercase tracking-wider mb-1">Active Hub</p>
                                    <p className="font-bold text-slate-800">{myHospital?.Hospitalname || myHospital?.HospName}</p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="max-w-6xl mx-auto px-6 mt-8">

                {/* Navigation Tabs */}
                <div className="flex flex-col sm:flex-row p-1 space-y-2 sm:space-y-0 sm:space-x-1 bg-slate-200/50 rounded-2xl mb-8 w-full sm:w-max mx-auto md:mx-0">
                    <button
                        onClick={() => setActiveTab('generate')}
                        className={`flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold transition-all duration-300 ${activeTab === 'generate'
                            ? 'bg-white text-green-700 shadow-sm ring-1 ring-black/5'
                            : 'text-slate-500 hover:text-slate-700 hover:bg-white/50'
                            }`}
                    >
                        <PlusCircle size={18} /> New Share
                    </button>
                    <button
                        onClick={() => setActiveTab('pending')}
                        className={`flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold transition-all duration-300 ${activeTab === 'pending'
                            ? 'bg-white text-green-700 shadow-sm ring-1 ring-black/5'
                            : 'text-slate-500 hover:text-slate-700 hover:bg-white/50'
                            }`}
                    >
                        <Activity size={18} /> Receive Patient
                    </button>
                    <button
                        onClick={() => setActiveTab('sent')}
                        className={`flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold transition-all duration-300 ${activeTab === 'sent'
                            ? 'bg-white text-green-700 shadow-sm ring-1 ring-black/5'
                            : 'text-slate-500 hover:text-slate-700 hover:bg-white/50'
                            }`}
                    >
                        <Share2 size={18} /> History
                    </button>
                </div>

                {/* Content Area */}
                <div className="relative">
                    {/* GENERATE TAB */}
                    {activeTab === 'generate' && (
                        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                            {/* Form Section */}
                            <div className="lg:col-span-3 bg-white rounded-3xl p-6 md:p-8 shadow-xl shadow-slate-200/40 border border-slate-100">
                                <h2 className="text-xl sm:text-2xl font-bold text-slate-800 mb-6 md:mb-8 flex items-start sm:items-center gap-3">
                                    <div className="h-6 sm:h-8 w-2 bg-[#019863] rounded-full shrink-0 mt-1 sm:mt-0"></div>
                                    <span>Initiate Handshake</span>
                                </h2>

                                <div className="space-y-8">
                                    {/* 1. Target Hospital */}
                                    <div className="relative group">
                                        <label className="block text-sm font-bold text-slate-700 mb-2">Target Institution Code</label>
                                        <div className="flex flex-col sm:flex-row gap-3">
                                            <div className="relative flex-1">
                                                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                                                <input
                                                    type="text"
                                                    placeholder="e.g. HOSP-1234"
                                                    value={searchHospCode}
                                                    onChange={(e) => setSearchHospCode(e.target.value.toUpperCase())}
                                                    onKeyPress={(e) => e.key === 'Enter' && searchHospital(searchHospCode)}
                                                    className="w-full pl-12 pr-4 py-4 bg-slate-50 border-2 border-slate-100 rounded-xl focus:outline-none focus:border-[#019863] focus:ring-4 focus:ring-[#019863]/10 transition-all font-mono uppercase font-bold text-slate-700 tracking-wider"
                                                />
                                            </div>
                                            <button
                                                onClick={() => searchHospital(searchHospCode)}
                                                disabled={searchingHosp}
                                                className="bg-[#019863] hover:bg-[#017a4f] active:scale-95 disabled:bg-slate-300 text-white px-8 py-4 sm:py-0 rounded-xl font-bold transition-all shadow-md shadow-[#019863]/20 flex z-10 items-center justify-center shrink-0 w-full sm:w-auto"
                                            >
                                                {searchingHosp ? <Spinner size={20} className="animate-spin" /> : 'Search'}
                                            </button>
                                        </div>
                                    </div>

                                    {/* 2 & 3. Selection reveals when hospital found */}
                                    <div className={`transition-all duration-500 overflow-hidden ${selectedHospital ? 'opacity-100 max-h-[800px]' : 'opacity-0 max-h-0'}`}>

                                        {/* Found Indicator */}
                                        <div className="mb-8 bg-green-50 border border-green-100 px-4 py-3 rounded-xl flex items-center gap-3">
                                            <CheckCircle className="text-green-500" size={20} />
                                            <p className="text-green-800 font-medium">Link established with <span className="font-bold">{selectedHospital?.Hospitalname || selectedHospital?.HospName}</span></p>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                            {/* Patient Select */}
                                            <div>
                                                <label className="block text-sm font-bold text-slate-700 mb-2">Patient Profile</label>
                                                <select
                                                    value={selectedPatient}
                                                    onChange={(e) => setSelectedPatient(e.target.value)}
                                                    disabled={patients.length === 0}
                                                    className="w-full px-4 py-4 bg-slate-50 border-2 border-slate-100 rounded-xl focus:outline-none focus:border-[#019863] focus:ring-4 focus:ring-[#019863]/10 transition-all text-slate-700 font-medium appearance-none cursor-pointer"
                                                    style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' fill=\'none\' viewBox=\'0 0 24 24\' stroke=\'%2364748b\'%3E%3Cpath stroke-linecap=\'round\' stroke-linejoin=\'round\' stroke-width=\'2\' d=\'M19 9l-7 7-7-7\'%3E%3C/path%3E%3C/svg%3E")', backgroundPosition: 'right 1rem center', backgroundRepeat: 'no-repeat', backgroundSize: '1.25em' }}
                                                >
                                                    <option value="">{patients.length === 0 ? 'No patients available' : 'Choose patient...'}</option>
                                                    {patients.map((patient) => (
                                                        <option key={patient._id} value={patient._id}>
                                                            {patient.name} ({patient.phone || patient.email})
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            {/* Doctor Select */}
                                            <div>
                                                <label className="block text-sm font-bold text-slate-700 mb-2">Recipient Provider</label>
                                                <select
                                                    value={selectedDoctor}
                                                    onChange={(e) => setSelectedDoctor(e.target.value)}
                                                    disabled={doctors.length === 0}
                                                    className="w-full px-4 py-4 bg-slate-50 border-2 border-slate-100 rounded-xl focus:outline-none focus:border-[#019863] focus:ring-4 focus:ring-[#019863]/10 transition-all text-slate-700 font-medium appearance-none cursor-pointer"
                                                    style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' fill=\'none\' viewBox=\'0 0 24 24\' stroke=\'%2364748b\'%3E%3Cpath stroke-linecap=\'round\' stroke-linejoin=\'round\' stroke-width=\'2\' d=\'M19 9l-7 7-7-7\'%3E%3C/path%3E%3C/svg%3E")', backgroundPosition: 'right 1rem center', backgroundRepeat: 'no-repeat', backgroundSize: '1.25em' }}
                                                >
                                                    <option value="">{doctors.length === 0 ? 'No providers available' : 'Target doctor...'}</option>
                                                    {doctors.map((doctor) => (
                                                        <option key={doctor._id} value={doctor.email}>
                                                            {doctor.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>

                                        <button
                                            onClick={generateInvitation}
                                            disabled={generatingCode || !selectedDoctor || !selectedPatient}
                                            className="w-full mt-10 bg-gradient-to-r from-[#019863] to-[#01b075] hover:from-[#017a4f] hover:to-[#019863] shadow-md shadow-[#019863]/30 text-white px-6 py-4 rounded-xl font-bold flex items-center justify-center gap-3 transition-all hover:scale-[1.01] active:scale-[0.98] disabled:opacity-50 disabled:hover:scale-100"
                                        >
                                            {generatingCode ? (
                                                <><Spinner className="animate-spin" size={20} /> Authorizing...</>
                                            ) : (
                                                <>Transmit Profile Securely <ArrowRight size={20} /></>
                                            )}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Sticky Code output area */}
                            <div className="lg:col-span-2">
                                <div className="sticky top-6">
                                    {generatedSuccess ? (
                                        <div className="bg-gradient-to-br from-[#017a4f] via-slate-800 to-slate-900 p-[1px] rounded-3xl shadow-2xl animate-in fade-in slide-in-from-top-4 duration-500">
                                            <div className="bg-slate-900/90 backdrop-blur-xl p-8 rounded-[23px] text-center w-full">
                                                <div className="h-16 w-16 mx-auto bg-green-500/20 text-green-400 flex items-center justify-center rounded-full mb-6 ring-4 ring-green-500/10">
                                                    <ShieldCheck size={32} />
                                                </div>
                                                <h3 className="text-white font-bold text-xl mb-2">Handshake Initiated</h3>
                                                <p className="text-green-200 text-sm mb-6">
                                                    The patient profile has been safely queued within our encrypted network.
                                                </p>

                                                <div className="bg-black/40 border border-green-900/50 rounded-xl p-5 mb-4">
                                                    <p className="text-green-400 text-sm font-bold uppercase tracking-widest mb-2 flex items-center justify-center gap-2">
                                                        <CheckCircle size={16} /> Access Code Generated
                                                    </p>
                                                    <p className="text-slate-300 text-sm leading-relaxed">
                                                        To ensure maximum security, the unique passing code has been securely deposited directly to the patient's private dashboard.
                                                    </p>
                                                </div>

                                                <p className="text-xs text-slate-400 mt-6 font-semibold uppercase tracking-wider">
                                                    Action Required
                                                </p>
                                                <p className="text-xs text-slate-500 mt-2">
                                                    Please inform the patient to access their portal and provide the passcode to the receiving facility to complete the operation.
                                                </p>

                                                <button
                                                    onClick={() => setGeneratedSuccess(false)}
                                                    className="w-full mt-6 bg-white/10 hover:bg-white/20 text-white font-semibold py-3 rounded-lg flex items-center justify-center gap-2 transition"
                                                >
                                                    Queue Another Profile
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="h-full min-h-[300px] border-2 border-dashed border-slate-200 rounded-3xl flex flex-col items-center justify-center p-6 sm:p-8 text-center bg-slate-50">
                                            <Activity className="text-slate-300 mb-4" size={48} />
                                            <h3 className="text-lg font-bold text-slate-400">Awaiting Transmission</h3>
                                            <p className="text-sm text-slate-400 max-w-xs mt-2">Fill out the handshake details to securely grant access across the network.</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* PENDING TAB (Receive Patient) */}
                    {activeTab === 'pending' && (
                        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 bg-white rounded-3xl p-6 md:p-8 shadow-xl shadow-slate-200/40 border border-slate-100 max-w-3xl mx-auto">
                            <div className="text-center mb-8">
                                <div className="h-20 w-20 mx-auto bg-green-50 text-[#019863] rounded-full flex items-center justify-center mb-6">
                                    <ShieldCheck size={40} />
                                </div>
                                <h2 className="text-xl sm:text-2xl font-bold text-slate-800 mb-2">Verify Patient Access</h2>
                                <p className="text-slate-500">Ask the patient for their secure Access Code generated by their other provider.</p>
                            </div>

                            <div className="flex flex-col sm:flex-row gap-4 mb-8">
                                <div className="relative flex-1">
                                    <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-400" size={24} />
                                    <input
                                        type="text"
                                        placeholder="Enter Access Code (e.g. INVX7Q9)"
                                        value={verifyCode}
                                        onChange={(e) => setVerifyCode(e.target.value.toUpperCase())}
                                        onKeyPress={(e) => e.key === 'Enter' && verifyInvitationCode()}
                                        className="w-full pl-16 pr-6 py-5 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:outline-none focus:border-[#019863] focus:ring-4 focus:ring-[#019863]/10 transition-all font-mono text-xl font-bold text-slate-800 tracking-widest uppercase placeholder:font-sans placeholder:tracking-normal placeholder:font-medium placeholder:text-base placeholder:text-slate-400"
                                    />
                                </div>
                                <button
                                    onClick={verifyInvitationCode}
                                    disabled={verifying || !verifyCode}
                                    className="bg-[#019863] hover:bg-[#017a4f] active:scale-95 disabled:bg-slate-300 disabled:scale-100 text-white px-8 py-5 sm:py-0 rounded-2xl font-bold transition-all shadow-lg shadow-[#019863]/20 flex z-10 items-center justify-center shrink-0 w-full sm:w-40"
                                >
                                    {verifying ? <Spinner size={24} className="animate-spin" /> : 'Verify'}
                                </button>
                            </div>

                            {/* Verified Invite Card */}
                            {verifiedInvite && (
                                <div className="bg-green-50/50 border border-green-100 p-8 rounded-3xl animate-in zoom-in-95 duration-300">
                                    <div className="flex items-center gap-3 mb-6 bg-white px-4 py-2 rounded-xl inline-flex shadow-sm border border-green-50">
                                        <CheckCircle className="text-green-500" size={20} />
                                        <span className="font-bold text-green-800">Verification Successful</span>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 mb-8">
                                        <div>
                                            <p className="text-sm font-semibold text-green-600/60 uppercase tracking-wider mb-2">Patient Details</p>
                                            <p className="text-2xl font-extrabold text-green-900">{verifiedInvite?.patientId?.name || verifiedInvite?.patientName || 'Unknown Patient'}</p>
                                        </div>
                                        <div>
                                            <p className="text-sm font-semibold text-green-600/60 uppercase tracking-wider mb-2">Origin Facility</p>
                                            <p className="text-lg font-bold text-green-800 flex items-center gap-2">
                                                <Building2 size={18} /> {verifiedInvite.fromHospCode}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex flex-col sm:flex-row gap-4">
                                        <button
                                            onClick={() => acceptInvitation(verifiedInvite.invitationCode)}
                                            className="flex-1 bg-[#019863] hover:bg-[#017a4f] text-white shadow-lg shadow-[#019863]/20 transition-all font-bold py-4 rounded-xl flex items-center justify-center gap-2"
                                        >
                                            <CheckCircle size={20} /> Authorize & Link Patient
                                        </button>
                                        <button
                                            onClick={() => rejectInvitation(verifiedInvite.invitationCode)}
                                            className="flex-none bg-white hover:bg-red-50 text-slate-500 hover:text-red-500 border border-slate-200 hover:border-red-200 transition-all px-6 py-4 rounded-xl flex items-center justify-center"
                                            title="Deny Handshake"
                                        >
                                            <XCircle size={24} />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* SENT TAB */}
                    {activeTab === 'sent' && (
                        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 bg-white rounded-3xl p-6 md:p-8 border border-slate-100 shadow-xl shadow-slate-200/40">
                            <h2 className="text-xl sm:text-2xl font-bold text-slate-800 mb-6 md:mb-8 flex items-start sm:items-center gap-3">
                                <Share2 className="text-[#019863] shrink-0 mt-1 sm:mt-0" />
                                <span>Handshake History</span>
                            </h2>

                            {loadingSentInvites ? (
                                <div className="text-center py-12">
                                    <Spinner size={32} className="animate-spin mx-auto text-[#019863] mb-3" />
                                    <p className="text-slate-500">Accessing archives...</p>
                                </div>
                            ) : sentInvites.length === 0 ? (
                                <div className="text-center py-16 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                                    <Share2 size={48} className="mx-auto text-slate-300 mb-4" />
                                    <h3 className="text-lg font-bold text-slate-500">No sent handshakes</h3>
                                    <p className="text-sm text-slate-400 mt-1">Initiate a handshake from the New Share tab to see history here.</p>
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="bg-slate-50 border-b border-slate-100">
                                                <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider rounded-tl-xl">Profile</th>
                                                <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Target Node</th>
                                                <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Provider</th>
                                                <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Status</th>
                                                <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider rounded-tr-xl">Date</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {sentInvites.map((invite) => (
                                                <tr key={invite._id} className="hover:bg-slate-50/50 transition-colors">
                                                    <td className="px-6 py-4">
                                                        <span className="font-bold text-slate-800">{invite.patientName}</span>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-100 text-xs font-bold text-slate-600">
                                                            {invite.toHospCode}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4 text-sm text-slate-600">
                                                        {invite.toDoctorEmail.split('@')[0]}
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        {getStatusBadge(invite.status)}
                                                    </td>
                                                    <td className="px-6 py-4 text-xs text-slate-500 font-medium">
                                                        {new Date(invite.createdAt).toLocaleDateString()}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default function CollaboratorPage() {
    const { data: session, status } = useSession();
    const router = useRouter();
    const [auth, setAuth] = useState(false);

    useEffect(() => {
        if (status === 'loading') return;
        if (status === 'unauthenticated') {
            router.push('/');
        } else if (status === 'authenticated') {
            const isAuthorized = session.user.role === 'admin' || session.user.role === 'doctor' || session.user.role === 'owner';
            if (isAuthorized) {
                setAuth(true);
            } else {
                router.push('/');
            }
        }
    }, [session, status, router]);

    if (status === "loading" || !auth) {
        return <AppLoader variant="fullpage" color="green" message="Loading Care Network..." />;
    }

    const userRole = session.user.role;

    return (
        <div className="flex flex-col md:flex-row min-h-screen bg-slate-50">
            <Sidebar userRole={userRole} activePage="Care Network" />
            <div className="flex-1 w-full relative">
                <CollaboratorContent />
            </div>
        </div>
    );
}
