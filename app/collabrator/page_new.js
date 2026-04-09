'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { toast } from 'react-toastify';
import { Search, Loader, Copy, CheckCircle, XCircle, Clock, Share2 } from 'lucide-react';
import { useHospCode } from '@/app/lib/hooks/useHospCode';

export default function CollaboratorPage() {
    const { data: session } = useSession();
    const { hospCode, loading: hospCodeLoading } = useHospCode();
    const [searchHospCode, setSearchHospCode] = useState('');
    const [selectedHospital, setSelectedHospital] = useState(null);
    const [myHospital, setMyHospital] = useState(null);
    const [doctors, setDoctors] = useState([]);
    const [patients, setPatients] = useState([]);
    const [selectedDoctor, setSelectedDoctor] = useState('');
    const [selectedPatient, setSelectedPatient] = useState('');
    const [searchingHosp, setSearchingHosp] = useState(false);
    
    // Invitation states
    const [generatedCode, setGeneratedCode] = useState('');
    const [generatingCode, setGeneratingCode] = useState(false);
    const [pendingInvites, setPendingInvites] = useState([]);
    const [loadingInvites, setLoadingInvites] = useState(false);
    const [sentInvites, setSentInvites] = useState([]);
    const [loadingSentInvites, setLoadingSentInvites] = useState(false);

    // Load logged-in doctor's hospital on mount
    useEffect(() => {
        if (hospCode && !myHospital) {
            loadMyHospital(hospCode);
            fetchMyPatients(hospCode);
            fetchPendingInvites();
            fetchSentInvites();
        }
    }, [hospCode]);

    // Fetch pending invitations
    const fetchPendingInvites = async () => {
        setLoadingInvites(true);
        try {
            const response = await fetch('/api/invitations/pending');
            if (response.ok) {
                const data = await response.json();
                setPendingInvites(data.data || []);
            }
        } catch (error) {
            console.error('Error fetching pending invites:', error);
        } finally {
            setLoadingInvites(false);
        }
    };

    // Fetch sent invitations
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

    // Load my hospital details
    const loadMyHospital = async (code) => {
        try {
            const response = await fetch(`/api/hospitals/${code}`);
            if (response.ok) {
                const data = await response.json();
                setMyHospital(data);
            }
        } catch (error) {
            console.error('Error loading my hospital:', error);
        }
    };

    // Fetch my patients (from logged-in doctor)
    const fetchMyPatients = async (code) => {
        if (!session?.user?.email) {
            return;
        }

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

    // Search Hospital (to find doctors for collaboration)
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
            setSelectedHospital(data);
            
            // Fetch doctors from this hospital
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

    // Fetch Doctors from searched hospital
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

    // Generate Invitation Code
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

            const result = await response.json();
            setGeneratedCode(result.data.invitationCode);
            toast.success('Invitation code generated!');
        } catch (error) {
            console.error('Error generating invitation:', error);
            toast.error('Error generating invitation code');
        } finally {
            setGeneratingCode(false);
        }
    };

    // Copy invitation code
    const copyCode = () => {
        navigator.clipboard.writeText(generatedCode);
        toast.success('Code copied to clipboard!');
    };

    // Accept invitation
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

            toast.success('Invitation accepted! Patient added to your list.');
            fetchPendingInvites(); // Refresh list
        } catch (error) {
            console.error('Error accepting invitation:', error);
            toast.error('Error accepting invitation');
        }
    };

    // Reject invitation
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

            toast.success('Invitation rejected');
            fetchPendingInvites(); // Refresh list
        } catch (error) {
            console.error('Error rejecting invitation:', error);
            toast.error('Error rejecting invitation');
        }
    };

    // Helper function to get status badge class
    const getStatusBadgeClass = (status) => {
        if (status === 'pending') {
            return 'text-sm font-bold px-2 py-1 rounded-full inline-block bg-yellow-200 text-yellow-800';
        }
        if (status === 'accepted') {
            return 'text-sm font-bold px-2 py-1 rounded-full inline-block bg-green-200 text-green-800';
        }
        if (status === 'rejected') {
            return 'text-sm font-bold px-2 py-1 rounded-full inline-block bg-red-200 text-red-800';
        }
        return 'text-sm font-bold px-2 py-1 rounded-full inline-block bg-gray-200 text-gray-800';
    };

    // Helper function to get card background class
    const getCardBackgroundClass = (status) => {
        if (status === 'pending') {
            return 'p-4 border border-blue-200 bg-blue-50 rounded-lg';
        }
        if (status === 'accepted') {
            return 'p-4 border border-green-200 bg-green-50 rounded-lg';
        }
        return 'p-4 border border-red-200 bg-red-50 rounded-lg';
    };

    if (!session) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-6">
                <div className="bg-white rounded-lg shadow-lg p-8 text-center">
                    <p className="text-gray-600">Please login to access this page</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6">
            <div className="max-w-5xl mx-auto">
                <div className="mb-8">
                    <h1 className="text-4xl font-bold text-gray-800 mb-2">Patient Collaborators</h1>
                    <p className="text-gray-600">Share patients with doctors in other hospitals through secure invitation codes</p>
                    <p className="text-sm text-gray-500 mt-2">Your Account: {session?.user?.email}</p>
                </div>

                {pendingInvites.length > 0 && (
                    <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg flex items-center gap-3">
                        <Clock className="text-yellow-600" size={20} />
                        <div className="flex-1">
                            <p className="font-semibold text-yellow-800">{pendingInvites.length} Pending Invitation{pendingInvites.length !== 1 ? 's' : ''}</p>
                            <p className="text-sm text-yellow-700">You have pending invitations to review</p>
                        </div>
                    </div>
                )}

                <div className="space-y-6">
                    <div className="bg-white rounded-lg shadow-lg p-8">
                        <h2 className="text-2xl font-bold text-gray-800 mb-6">Generate Invitation Code</h2>

                        <div className="mb-8 p-4 bg-green-50 border border-green-200 rounded-lg">
                            <p className="text-sm font-semibold text-gray-700 mb-2">Your Hospital</p>
                            {myHospital && (
                                <p className="text-sm text-gray-600">
                                    <span className="font-semibold">Hospital:</span> {myHospital?.HospName || myHospital?.name}
                                </p>
                            )}
                        </div>

                        <div className="mb-8">
                            <label className="block text-sm font-semibold text-gray-700 mb-2">
                                Select Hospital for Invitation
                            </label>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    placeholder="Enter Hospital Code"
                                    value={searchHospCode}
                                    onChange={(e) => setSearchHospCode(e.target.value.toUpperCase())}
                                    onKeyPress={(e) => e.key === 'Enter' && searchHospital(searchHospCode)}
                                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                                <button
                                    onClick={() => searchHospital(searchHospCode)}
                                    disabled={searchingHosp}
                                    className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white px-6 py-2 rounded-lg flex items-center gap-2 transition"
                                >
                                    {searchingHosp ? <Loader size={18} className="animate-spin" /> : <Search size={18} />}
                                    Search
                                </button>
                            </div>
                        </div>

                        {selectedHospital && (
                            <>
                                <div className="mb-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                                    <p className="text-sm text-gray-600">
                                        <span className="font-semibold">Selected:</span> {selectedHospital.HospName}
                                    </p>
                                </div>

                                <div className="mb-8">
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                                        Select Doctor to Invite
                                    </label>
                                    <select
                                        value={selectedDoctor}
                                        onChange={(e) => setSelectedDoctor(e.target.value)}
                                        disabled={doctors.length === 0}
                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    >
                                        <option value="">{doctors.length === 0 ? 'No doctors' : 'Choose a doctor'}</option>
                                        {doctors.map((doctor) => (
                                            <option key={doctor._id} value={doctor.email}>
                                                {doctor.name} ({doctor.email})
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="mb-8">
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                                        Select Patient to Share
                                    </label>
                                    <select
                                        value={selectedPatient}
                                        onChange={(e) => setSelectedPatient(e.target.value)}
                                        disabled={patients.length === 0}
                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    >
                                        <option value="">{patients.length === 0 ? 'No patients' : 'Choose a patient'}</option>
                                        {patients.map((patient) => (
                                            <option key={patient._id} value={patient._id}>
                                                {patient.name} ({patient.email})
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {generatedCode && (
                                    <div className="mb-8 p-4 bg-green-50 border border-green-200 rounded-lg">
                                        <p className="text-sm font-semibold text-green-800 mb-3">Your Invitation Code:</p>
                                        <div className="flex items-center gap-2">
                                            <code className="flex-1 bg-white px-4 py-2 border border-green-300 rounded font-mono text-lg font-bold text-green-700">
                                                {generatedCode}
                                            </code>
                                            <button
                                                onClick={copyCode}
                                                className="bg-green-600 hover:bg-green-700 text-white p-2 rounded transition"
                                            >
                                                <Copy size={20} />
                                            </button>
                                        </div>
                                        <p className="text-xs text-green-700 mt-2">Share this code with the doctor</p>
                                    </div>
                                )}

                                <button
                                    onClick={generateInvitation}
                                    disabled={generatingCode || !selectedDoctor || !selectedPatient}
                                    className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-400 text-white py-3 rounded-lg font-semibold flex items-center justify-center gap-2 transition"
                                >
                                    {generatingCode ? (
                                        <>
                                            <Loader size={20} className="animate-spin" />
                                            Generating Code...
                                        </>
                                    ) : (
                                        <>
                                            <Share2 size={20} />
                                            Generate Invitation Code
                                        </>
                                    )}
                                </button>
                            </>
                        )}
                    </div>

                    <div className="bg-white rounded-lg shadow-lg p-8">
                        <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-2">
                            <Clock size={24} className="text-yellow-600" />
                            Pending Invitations ({pendingInvites.length})
                        </h2>

                        {loadingInvites ? (
                            <div className="text-center py-8">
                                <Loader size={32} className="animate-spin mx-auto text-blue-600" />
                                <p className="text-gray-600 mt-2">Loading invitations...</p>
                            </div>
                        ) : pendingInvites.length === 0 ? (
                            <div className="text-center py-8">
                                <Clock size={48} className="mx-auto text-gray-300" />
                                <p className="text-gray-600 mt-2">No pending invitations</p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {pendingInvites.map((invite) => (
                                    <div key={invite._id} className="p-4 border border-yellow-200 bg-yellow-50 rounded-lg">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                            <div>
                                                <p className="text-xs text-gray-500 font-semibold">FROM DOCTOR</p>
                                                <p className="text-sm font-semibold text-gray-800">{invite.fromDoctorEmail}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-gray-500 font-semibold">HOSPITAL</p>
                                                <p className="text-sm font-semibold text-gray-800">{invite.fromHospCode}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-gray-500 font-semibold">PATIENT</p>
                                                <p className="text-sm font-semibold text-gray-800">{invite.patientName}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-gray-500 font-semibold">CODE</p>
                                                <p className="text-sm font-mono font-bold text-yellow-700">{invite.invitationCode}</p>
                                            </div>
                                        </div>

                                        <div className="flex gap-2">
                                            <button
                                                onClick={() => acceptInvitation(invite.invitationCode)}
                                                className="flex-1 bg-green-600 hover:bg-green-700 text-white py-2 rounded font-semibold flex items-center justify-center gap-2 transition"
                                            >
                                                <CheckCircle size={18} />
                                                Accept
                                            </button>
                                            <button
                                                onClick={() => rejectInvitation(invite.invitationCode)}
                                                className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2 rounded font-semibold flex items-center justify-center gap-2 transition"
                                            >
                                                <XCircle size={18} />
                                                Reject
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="bg-white rounded-lg shadow-lg p-8">
                        <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-2">
                            <Share2 size={24} className="text-blue-600" />
                            Your Sent Invitations ({sentInvites.length})
                        </h2>

                        {loadingSentInvites ? (
                            <div className="text-center py-8">
                                <Loader size={32} className="animate-spin mx-auto text-blue-600" />
                                <p className="text-gray-600 mt-2">Loading your sent invitations...</p>
                            </div>
                        ) : sentInvites.length === 0 ? (
                            <div className="text-center py-8">
                                <Share2 size={48} className="mx-auto text-gray-300" />
                                <p className="text-gray-600 mt-2">No sent invitations</p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {sentInvites.map((invite) => (
                                    <div
                                        key={invite._id}
                                        className={getCardBackgroundClass(invite.status)}
                                    >
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                            <div>
                                                <p className="text-xs text-gray-500 font-semibold">TO DOCTOR</p>
                                                <p className="text-sm font-semibold text-gray-800">{invite.toDoctorEmail}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-gray-500 font-semibold">HOSPITAL</p>
                                                <p className="text-sm font-semibold text-gray-800">{invite.toHospCode}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-gray-500 font-semibold">PATIENT</p>
                                                <p className="text-sm font-semibold text-gray-800">{invite.patientName}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-gray-500 font-semibold">STATUS</p>
                                                <span className={getStatusBadgeClass(invite.status)}>
                                                    {invite.status?.charAt(0).toUpperCase() + (invite.status?.slice(1) || '')}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="text-xs text-gray-500">
                                            Sent: {new Date(invite.createdAt).toLocaleDateString()} at {new Date(invite.createdAt).toLocaleTimeString()}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
