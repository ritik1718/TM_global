'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSession, signIn, signOut } from 'next-auth/react';
import Link from 'next/link';
import { User, ClipboardList, Stethoscope, Settings, UserPlus, Pill, Edit, BarChart3, Monitor, EyeOff, Eye, CheckSquare } from "lucide-react";
import moment from 'moment';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/AdminSidebar';
import { useHospCode } from '@/app/lib/hooks/useHospCode';

// Helper function to call the Cloudinary delete API
const deleteImageFromCloudinary = async (public_id) => {
    try {
        const res = await fetch('/api/cloudinary-delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ public_id }),
        });

        if (!res.ok) {
            const errorData = await res.json();
            throw new Error(errorData.message || 'Failed to delete image from Cloudinary.');
        }

        const data = await res.json();
        console.log('Cloudinary delete response:', data.message);
        return true;
    } catch (error) {
        console.error("Error deleting image from Cloudinary:", error);
        toast.error(`Could not delete profile picture: ${error.message}`);
        return false;
    }
};

// PatientList Component
const PatientList = ({ auth }) => {
    const { hospCode, isLoading: hospCodeLoading } = useHospCode();
    const [patients, setPatients] = useState([]);
    const [dateTime, setDateTime] = useState({});
    const { data: session, status } = useSession();
    const [drName, setDrName] = useState('');
    const [hideCanceled, setHideCanceled] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    
    const router = useRouter();

    // Callback to fetch all patient data
    const fetchPatients = useCallback(async () => {
        if (status === 'authenticated' && session?.user?.email && hospCode) {
            try {
                const apiUrl = `/api/get-patients?HospCode=${hospCode}&doctorEmail=${encodeURIComponent(session.user.email)}`;

                const res = await fetch(apiUrl, {
                    method: 'GET',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                });

                if (res.ok) {
                    const data = await res.json();
                    setPatients(data.data || []);
                    if (data.message && data.data.length === 0) {
                        toast.info(data.message);
                    }
                } else if (res.status === 404) {
                    const errorData = await res.json();
                    toast.info(errorData.message || "No patient data found for this doctor or hospital.");
                    setPatients([]);
                } else {
                    const errorData = await res.json();
                    throw new Error(errorData.message || `Failed to fetch patients: ${res.statusText}`);
                }

            } catch (error) {
                console.error("Error fetching patients:", error);
                toast.error(error.message || "Failed to load patient data.");
                setPatients([]);
            }
        }
    }, [session, status, hospCode]);

    // Effect to fetch patients when session status changes
    useEffect(() => {
        if (status === 'loading') return;
        if (status === 'authenticated') {
            fetchPatients();
        }
    }, [status, fetchPatients]);

    // Check hospital selection
    useEffect(() => {
        if (status === 'loading' || hospCodeLoading) return;
        if (!hospCode) {
            router.push('/hospitals');
        }
    }, [hospCode, hospCodeLoading, status, router]);

    // Function to calculate age from DOB
    const calculateAge = (dob) => {
        if (!dob) return 'N/A';
        const birthDate = moment(dob);
        const today = moment();
        return today.diff(birthDate, 'years');
    };

    // Handle appointment date input change
    const handleDate = (email, value) => {
        setDateTime((prev) => ({
            ...prev,
            [email]: {
                ...prev[email],
                date: value,
            },
        }));
    };

    // Handle appointment time input change
    const handleTime = (email, value) => {
        setDateTime((prev) => ({
            ...prev,
            [email]: {
                ...prev[email],
                time: value,
            },
        }));
    };

    // Post appointment date/time and update status to Approved
    const postDate = async (email, e) => {
        e.preventDefault();
        const currentCustomer = patients.find((item) => item.email === email);
        if (!currentCustomer) {
            toast.error('Patient details not found!');
            return;
        }
        const { date, time } = dateTime[email] || {};
        if (!date || !time) {
            toast.error('Date and Time are required!');
            return;
        }
        try {
            const res = await fetch(`/api/customerdate/${hospCode}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: currentCustomer.email,
                    date: date,
                    time: time,
                    appointmentStatus: "Approved"
                }),
            });
            const details = await res.json();
            const { message, error } = details;
            if (error) {
                toast.error(error);
            } else {
                toast.success(message);

                fetchPatients();
                setDateTime(prev => {
                    const newState = { ...prev };
                    delete newState[email];
                    return newState;
                });
            }
        } catch (error) {
            console.error("Error posting date:", error);
            toast.error(`Failed to set appointment: ${error.message}`);
        }
    };

    // Function to cancel an appointment
    const cancelAppointment = async (email) => {
        if (!window.confirm("Are you sure you want to cancel this appointment?")) {
            return;
        }
        try {
            const res = await fetch(`/api/cancleAppointment/${hospCode}/${encodeURIComponent(email)}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
            });
            const data = await res.json();
            if (data.error) {
                toast.error(data.error);
            } else {
                toast.success(data.message);
                fetchPatients();
                setDateTime(prev => {
                    const newState = { ...prev };
                    delete newState[email];
                    return newState;
                });
            }
        } catch (error) {
            console.error("Error canceling appointment:", error);
            toast.error(`Failed to cancel appointment: ${error.message}`);
        }
    };
    
    // Function to close an appointment and set status to "ALLDONE"
    const closeAppointment = async (email) => {
        if (!window.confirm("Are you sure you want to close this appointment? This patient will be removed from your active list.")) {
            return;
        }
        try {
            const res = await fetch(`/api/All-done-status/${hospCode}/${encodeURIComponent(email)}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
            });

            if (!res.ok) {
                 const errorData = await res.json();
                 throw new Error(errorData.error || 'Failed to close appointment');
            }

            const data = await res.json();
            if (data.error) {
                toast.error(data.error);
            } else {
                toast.success(data.message || "Appointment closed successfully.");
                fetchPatients();
            }
        } catch (error) {
            console.error("Error closing appointment:", error);
            toast.error(`Failed to close appointment: ${error.message}`);
        }
    };

    // Delete customer
    const deleteCustomer = async (email) => {
        if (!window.confirm("Are you sure you want to delete this patient record? This action cannot be undone.")) {
            return;
        }
        try {
            // Find patient to get profile picture public_id
            const patientToDelete = patients.find(p => p.email === email);
            if (patientToDelete && patientToDelete.profilePicture) {
                // Extract public_id from URL
                const urlParts = patientToDelete.profilePicture.split('/');
                const publicIdWithExtension = urlParts[urlParts.length - 1];
                const public_id = publicIdWithExtension.split('.')[0];
                
                if (public_id) {
                    await deleteImageFromCloudinary(public_id);
                }
            }

            const res = await fetch(`/api/${hospCode}/${encodeURIComponent(email)}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            const { message, error } = data;
            if (error) {
                toast.error(error);
            } else {
                toast.success(message);
                fetchPatients();
                setDateTime(prev => {
                    const newState = { ...prev };
                    delete newState[email];
                    return newState;
                });
            }
        } catch (error) {
            console.error("Error deleting customer:", error);
            toast.error(`Failed to delete patient: ${error.message}`);
        }
    };

    // Filter and sort patients
    const sortedPatients = useMemo(() => {
        const filtered = patients.filter((p) =>
            p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            p.email.toLowerCase().includes(searchQuery.toLowerCase())
        );
        
        const today = moment().startOf('day');
        const tomorrow = moment().add(1, 'days').startOf('day');

        const approvedPatients = filtered.filter(p => p.appointmentStatus === "Approved");
        const notApprovedPatients = filtered.filter(p => p.appointmentStatus === "Not Approved");
        const canceledPatients = filtered.filter(p => p.appointmentStatus === "CANCELED");
        const allDonePatients = filtered.filter(p => p.appointmentStatus === "ALLDONE");

        const todayAppointments = approvedPatients.filter(p => p.Pdate && p.Pdate.length > 0 && moment(p.Pdate[p.Pdate.length - 1]).isSame(today, 'day'))
            .sort((a, b) => {
                const timeA = moment(a.Pdate[a.Pdate.length - 1] + ' ' + a.Ptime[a.Ptime.length - 1]);
                const timeB = moment(b.Pdate[b.Pdate.length - 1] + ' ' + b.Ptime[b.Ptime.length - 1]);
                return timeA.valueOf() - timeB.valueOf();
            });

        const tomorrowAppointments = approvedPatients.filter(p => p.Pdate && p.Pdate.length > 0 && moment(p.Pdate[p.Pdate.length - 1]).isSame(tomorrow, 'day'))
            .sort((a, b) => {
                const timeA = moment(a.Pdate[a.Pdate.length - 1] + ' ' + a.Ptime[a.Ptime.length - 1]);
                const timeB = moment(b.Pdate[b.Pdate.length - 1] + ' ' + b.Ptime[b.Ptime.length - 1]);
                return timeA.valueOf() - timeB.valueOf();
            });

        const otherApprovedAppointments = approvedPatients.filter(p =>
            !(p.Pdate && p.Pdate.length > 0 && (moment(p.Pdate[p.Pdate.length - 1]).isSame(today, 'day') || moment(p.Pdate[p.Pdate.length - 1]).isSame(tomorrow, 'day')))
        ).sort((a, b) => {
            const dateA = a.Pdate && a.Pdate.length > 0 ? moment(a.Pdate[a.Pdate.length - 1]) : moment('1900-01-01');
            const dateB = b.Pdate && b.Pdate.length > 0 ? moment(b.Pdate[b.Pdate.length - 1]) : moment('1900-01-01');
            return dateA.valueOf() - dateB.valueOf();
        });

        return {
            todayAppointments,
            tomorrowAppointments,
            otherApprovedAppointments,
            notApprovedPatients,
            canceledPatients,
            allDonePatients,
        };
    }, [patients, searchQuery]);

    // Render patient card function
    const renderPatientCard = (item, isAppointmentSection = false) => {
        const { name, email, phone, gender, dob, profilePicture, appointmentStatus, Pdate, Ptime, PatientDate } = item;
        const age = calculateAge(dob);
        
        const currentDateTime = dateTime[email] || {};
        const displayDate = currentDateTime.date !== undefined ? currentDateTime.date : (Pdate && Pdate.length > 0 ? moment(Pdate[Pdate.length - 1]).format('YYYY-MM-DD') : '');
        const displayTime = currentDateTime.time !== undefined ? currentDateTime.time : (Ptime && Ptime.length > 0 ? Ptime[Ptime.length - 1] : '');

        return (
            <div key={item._id || email} className="p-4 border rounded-lg bg-white shadow-sm">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center space-y-4 md:space-y-0">
                    <div className="flex items-start md:items-center space-x-4">
                        <Link href={`/PatientDashboard/${encodeURIComponent(email)}`}>
                            <img
                                src={profilePicture || 'https://placehold.co/48x48/E0E0E0/6C6C6C?text=P'}
                                alt={name}
                                className="w-12 h-12 rounded-full object-cover"
                            />
                        </Link>
                        <div>
                            <Link href={`/PatientDashboard/${encodeURIComponent(email)}`}>
                                <p className="font-semibold text-gray-800">{name}</p>
                            </Link>
                            <p className="text-gray-500 text-sm break-all">{email} &bull; {phone}</p>
                            <p className="text-gray-600 text-sm">
                                Age: {age} &bull; Gender: {gender} &bull; Status:{' '}
                                <span
                                    className={`font-medium ${
                                        appointmentStatus === 'Approved'
                                            ? 'text-green-600'
                                            : appointmentStatus === 'Not Approved'
                                            ? 'text-orange-600'
                                            : appointmentStatus === 'CANCELED'
                                            ? 'text-red-600'
                                            : appointmentStatus === 'ALLDONE'
                                            ? 'text-blue-600'
                                            : 'text-gray-600'
                                    }`}
                                >
                                    {appointmentStatus}
                                </span>
                            </p>

                            {/* Preferred dates */}
                            {PatientDate && PatientDate.length > 0 && (
                                <p className="text-sm mt-1">
                                    <span className="font-semibold text-gray-700">Preferred Dates: </span>
                                    <span className="text-blue-600 font-medium">
                                        {PatientDate.map(date =>
                                            moment(date).format('DD MMM YYYY')
                                        ).join(' | ')}
                                    </span>
                                </p>
                            )}

                            {isAppointmentSection && displayDate && displayTime && (
                                <p className="text-gray-600 text-sm">
                                    Appointment: {moment(displayDate).format('DD MMM YYYY')} at {displayTime}
                                </p>
                            )}
                        </div>
                    </div>
                    <div className="flex flex-row space-x-2 w-full md:w-auto">
                        <Link
                            href={`/prescription/${encodeURIComponent(email)}`}
                            className="w-full md:w-auto"
                        >
                            <button className="w-full md:w-auto flex items-center justify-center gap-2 px-3 py-1 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-100 focus:ring-2 focus:ring-gray-300 transition-colors duration-200">
                                <Pill size={18} /> <span className="hidden md:inline">Prescription</span>
                            </button>
                        </Link>
                        <Link
                            href={`/editCustByDoct/${encodeURIComponent(email)}`}
                            className="w-full md:w-auto"
                        >
                            <button className="w-full md:w-auto flex items-center justify-center gap-2 px-3 py-1 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-100 focus:ring-2 focus:ring-gray-300 transition-colors duration-200">
                                <Edit size={18} /> <span className="hidden md:inline">Edit</span>
                            </button>
                        </Link>
                    </div>
                </div>

                {appointmentStatus === "Not Approved" && (
                    <div className="mt-4 flex flex-col md:flex-row items-start md:items-center space-y-4 md:space-y-0 md:space-x-4 border-t border-gray-200 pt-4">
                        <div className="flex md:flex-row md:items-center gap-4 w-full">
                            <div className="w-full md:w-auto flex-1">
                                <label
                                    htmlFor={`appointment-date-${item._id}`}
                                    className="block md:inline text-sm text-gray-600 mb-1 md:mb-0 md:mr-2"
                                >
                                    Appointment Date:
                                </label>
                                <input
                                    type="date"
                                    id={`appointment-date-${item._id}`}
                                    className="w-full md:w-auto border border-gray-300 rounded-md px-2 py-1 text-sm focus:ring-blue-500 focus:border-blue-500"
                                    value={displayDate}
                                    onChange={(e) => handleDate(email, e.target.value)}
                                />
                            </div>
                            <div className="w-full md:w-auto flex-1">
                                <label
                                    htmlFor={`appointment-time-${item._id}`}
                                    className="block md:inline text-sm text-gray-600 mb-1 md:mb-0 md:mr-2"
                                >
                                    Time:
                                </label>
                                <input
                                    type="time"
                                    id={`appointment-time-${item._id}`}
                                    className="w-full md:w-auto border border-gray-300 rounded-md px-2 py-1 text-sm focus:ring-blue-500 focus:border-blue-500"
                                    value={displayTime}
                                    onChange={(e) => handleTime(email, e.target.value)}
                                />
                            </div>
                        </div>
                        <div className="flex space-x-2 w-full md:w-auto flex-shrink-0">
                            <button
                                className="flex-1 md:flex-none px-3 py-1 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors duration-200"
                                onClick={(e) => postDate(email, e)}
                            >
                                Approve
                            </button>
                            <button
                                className="flex-1 md:flex-none px-3 py-1 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors duration-200"
                                onClick={() => cancelAppointment(email)}
                            >
                                Cancel
                            </button>
                            <button
                                className="flex-1 md:flex-none px-3 py-1 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition-colors duration-200"
                                onClick={() => deleteCustomer(email)}
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                )}

                {appointmentStatus === "Approved" && (
                    <div className="mt-4 flex flex-col md:flex-row items-start md:items-center space-y-4 md:space-y-0 md:space-x-4 border-t border-gray-200 pt-4">
                        <div className="w-full md:w-auto flex-1">
                            <label
                                htmlFor={`appointment-date-${item._id}`}
                                className="block md:inline text-sm text-gray-600 mb-1 md:mb-0 md:mr-2"
                            >
                                Appointment Date:
                            </label>
                            <input
                                type="date"
                                id={`appointment-date-${item._id}`}
                                className="w-full md:w-auto border border-gray-300 rounded-md px-2 py-1 text-sm focus:ring-blue-500 focus:border-blue-500"
                                value={displayDate}
                                onChange={(e) => handleDate(email, e.target.value)}
                            />
                        </div>
                        <div className="w-full md:w-auto flex-1">
                            <label
                                htmlFor={`appointment-time-${item._id}`}
                                className="block md:inline text-sm text-gray-600 mb-1 md:mb-0 md:mr-2"
                            >
                                Time:
                            </label>
                            <input
                                type="time"
                                id={`appointment-time-${item._id}`}
                                className="w-full md:w-auto border border-gray-300 rounded-md px-2 py-1 text-sm focus:ring-blue-500 focus:border-blue-500"
                                value={displayTime}
                                onChange={(e) => handleTime(email, e.target.value)}
                            />
                        </div>
                        <div className="flex flex-wrap gap-2 w-full md:w-auto justify-start">
                            <button
                                className="flex-1 md:flex-none px-3 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors duration-200"
                                onClick={(e) => postDate(email, e)}
                            >
                                Update
                            </button>
                            {/* Close appointment button */}
                            <button
                                className="flex-1 md:flex-none px-3 py-1 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors duration-200 flex items-center gap-2"
                                onClick={() => closeAppointment(email)}
                            >
                                <CheckSquare size={16} /> Close
                            </button>
                            <button
                                className="flex-1 md:flex-none px-3 py-1 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors duration-200"
                                onClick={() => cancelAppointment(email)}
                            >
                                Cancel
                            </button>
                            <button
                                className="flex-1 md:flex-none px-3 py-1 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition-colors duration-200"
                                onClick={() => deleteCustomer(email)}
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                )}

                {appointmentStatus === "CANCELED" && (
                    <div className="mt-4 flex flex-col md:flex-row items-start md:items-center space-y-4 md:space-y-0 md:space-x-4 border-t border-gray-200 pt-4">
                        <div className="w-full md:w-auto flex-1">
                            <label
                                htmlFor={`appointment-date-${item._id}`}
                                className="block md:inline text-sm text-gray-600 mb-1 md:mb-0 md:mr-2"
                            >
                                Appointment Date:
                            </label>
                            <input
                                type="date"
                                id={`appointment-date-${item._id}`}
                                className="w-full md:w-auto border border-gray-300 rounded-md px-2 py-1 text-sm focus:ring-blue-500 focus:border-blue-500"
                                value={displayDate}
                                onChange={(e) => handleDate(email, e.target.value)}
                            />
                        </div>
                        <div className="w-full md:w-auto flex-1">
                            <label
                                htmlFor={`appointment-time-${item._id}`}
                                className="block md:inline text-sm text-gray-600 mb-1 md:mb-0 md:mr-2"
                            >
                                Time:
                            </label>
                            <input
                                type="time"
                                id={`appointment-time-${item._id}`}
                                className="w-full md:w-auto border border-gray-300 rounded-md px-2 py-1 text-sm focus:ring-blue-500 focus:border-blue-500"
                                value={displayTime}
                                onChange={(e) => handleTime(email, e.target.value)}
                            />
                        </div>
                        <div className="flex space-x-2 w-full md:w-auto flex-shrink-0">
                            <button
                                className="flex-1 md:flex-none px-3 py-1 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors duration-200"
                                onClick={(e) => postDate(email, e)}
                            >
                                Approve
                            </button>
                            <button
                                className="flex-1 md:flex-none px-3 py-1 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition-colors duration-200"
                                onClick={() => deleteCustomer(email)}
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                )}

                {appointmentStatus === "ALLDONE" && (
                    <div className="mt-4 flex flex-col md:flex-row items-start md:items-center space-y-4 md:space-y-0 md:space-x-4 border-t border-gray-200 pt-4">
                        <div className="w-full md:w-auto flex-1">
                            <label
                                htmlFor={`appointment-date-${item._id}`}
                                className="block md:inline text-sm text-gray-600 mb-1 md:mb-0 md:mr-2"
                            >
                                Appointment Date:
                            </label>
                            <input
                                type="date"
                                id={`appointment-date-${item._id}`}
                                className="w-full md:w-auto border border-gray-300 rounded-md px-2 py-1 text-sm focus:ring-blue-500 focus:border-blue-500"
                                value={displayDate}
                                onChange={(e) => handleDate(email, e.target.value)}
                            />
                        </div>
                        <div className="w-full md:w-auto flex-1">
                            <label
                                htmlFor={`appointment-time-${item._id}`}
                                className="block md:inline text-sm text-gray-600 mb-1 md:mb-0 md:mr-2"
                            >
                                Time:
                            </label>
                            <input
                                type="time"
                                id={`appointment-time-${item._id}`}
                                className="w-full md:w-auto border border-gray-300 rounded-md px-2 py-1 text-sm focus:ring-blue-500 focus:border-blue-500"
                                value={displayTime}
                                onChange={(e) => handleTime(email, e.target.value)}
                            />
                        </div>
                        <div className="flex space-x-2 w-full md:w-auto flex-shrink-0">
                            <button
                                className="flex-1 md:flex-none px-3 py-1 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors duration-200"
                                onClick={(e) => postDate(email, e)}
                            >
                                Approve
                            </button>
                            <button
                                className="flex-1 md:flex-none px-3 py-1 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors duration-200"
                                onClick={() => cancelAppointment(email)}
                            >
                                Cancel
                            </button>
                            <button
                                className="flex-1 md:flex-none px-3 py-1 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition-colors duration-200"
                                onClick={() => deleteCustomer(email)}
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                )}
            </div>
        );
    };

    // Loading state
    if (status === 'loading' || hospCodeLoading) {
        return (
            <div className="flex-1 p-4 md:p-6 bg-gray-50 flex justify-center items-center">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-[#019863] mx-auto mb-4"></div>
                    <p className="text-xl text-gray-600">Loading patients...</p>
                </div>
            </div>
        );
    }

    // No hospital selected
    if (!hospCode) {
        return null;
    }

    return (
        <div className="flex-1 p-4 md:p-6 bg-gray-50">
            <ToastContainer
                position="top-right"
                autoClose={5000}
                hideProgressBar={false}
                newestOnTop={false}
                closeOnClick
                rtl={false}
                pauseOnFocusLoss
                draggable
                pauseOnHover
            />
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6">
                <h1 className="text-2xl font-bold mb-4 md:mb-0 text-gray-800">Patients & Appointments</h1>
                <div className="flex items-center space-x-4">
                    {drName && <p className="text-lg text-gray-600">Welcome, Dr. {drName}</p>}
                    <Link href={"/createPatient"}>
                        <button className="flex items-center gap-2 bg-green-500 text-white px-4 py-2 rounded-md hover:bg-green-600 transition-colors duration-200">
                            <UserPlus size={18} />
                            Create Patient
                        </button>
                    </Link>
                </div>
            </div>

            <input
                type="text"
                placeholder="Search patients..."
                className="border rounded px-3 py-2 w-full mb-6 focus:ring-blue-500 focus:border-blue-500"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
            />

            <div className="mb-4 flex items-center space-x-2">
                <label htmlFor="hideCanceled" className="text-gray-700 flex items-center cursor-pointer">
                    <input
                        type="checkbox"
                        id="hideCanceled"
                        checked={hideCanceled}
                        onChange={() => setHideCanceled(!hideCanceled)}
                        className="mr-2 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                    {hideCanceled ? (
                        <>
                            <EyeOff size={18} className="inline-block mr-1" /> Hide Canceled Appointments
                        </>
                    ) : (
                        <>
                            <Eye size={18} className="inline-block mr-1" /> Show Canceled Appointments
                        </>
                    )}
                </label>
            </div>

            {patients.length === 0 && status !== 'loading' ? (
                <div className="text-center py-10 text-gray-500">
                    No patient data found for your account in this hospital.
                </div>
            ) : (
                <div className="space-y-6">
                    {sortedPatients.todayAppointments.length > 0 && (
                        <>
                            <h2 className="text-xl font-semibold text-gray-800 mb-3">Appointments for today 📅</h2>
                            <div className="space-y-4 mb-6">
                                {sortedPatients.todayAppointments.map((item) => renderPatientCard(item, true))}
                            </div>
                            <hr className="my-6 border-gray-200" />
                        </>
                    )}

                    {sortedPatients.tomorrowAppointments.length > 0 && (
                        <>
                            <h2 className="text-xl font-semibold text-gray-800 mb-3">Appointments for Tomorrow 🗓️</h2>
                            <div className="space-y-4 mb-6">
                                {sortedPatients.tomorrowAppointments.map((item) => renderPatientCard(item, true))}
                            </div>
                            <hr className="my-6 border-gray-200" />
                        </>
                    )}

                    {sortedPatients.otherApprovedAppointments.length > 0 && (
                        <>
                            <h2 className="text-xl font-semibold text-gray-800 mb-3">Other Approved Appointments ✅</h2>
                            <div className="space-y-4 mb-6">
                                {sortedPatients.otherApprovedAppointments.map((item) => renderPatientCard(item, true))}
                            </div>
                            <hr className="my-6 border-gray-200" />
                        </>
                    )}

                    {sortedPatients.notApprovedPatients.length > 0 && (
                        <>
                            <h2 className="text-xl font-semibold text-gray-800 mb-3">Pending Appointments ⏳</h2>
                            <div className="space-y-4 mb-6">
                                {sortedPatients.notApprovedPatients.map((item) => renderPatientCard(item))}
                            </div>
                            <hr className="my-6 border-gray-200" />
                        </>
                    )}

                    {!hideCanceled && sortedPatients.canceledPatients.length > 0 && (
                        <>
                            <h2 className="text-xl font-semibold text-gray-800 mb-3">Canceled Appointments ❌</h2>
                            <div className="space-y-4 mb-6">
                                {sortedPatients.canceledPatients.map((item) => renderPatientCard(item))}
                            </div>
                            <hr className="my-6 border-gray-200" />
                        </>
                    )}

                    {sortedPatients.allDonePatients.length > 0 && (
                        <>
                            <h2 className="text-xl font-semibold text-gray-800 mb-3">Completed Appointments ✅</h2>
                            <div className="space-y-4 mb-6">
                                {sortedPatients.allDonePatients.map((item) => renderPatientCard(item))}
                            </div>
                        </>
                    )}
                </div>
            )}
        </div>
    );
};

// Main Dashboard Component
const Dashboard = () => {
    const { data: session, status } = useSession();
    const router = useRouter();
    const [auth, setAuth] = useState(false);
    
    useEffect(() => {
        if (status === 'loading') return;
        if (status === 'unauthenticated') {
            router.push('/');
        } else if (status === 'authenticated') {
            const isAuthorized = session.user.role === 'admin' || session.user.role === 'doctor';
            if (isAuthorized) {
                setAuth(true);
            } else {
                router.push('/');
            }
        }
    }, [session, status, router]);

    if (status === "loading" || !auth) {
        return (
            <div className="flex justify-center items-center min-h-screen">
                <div className="text-center">
                    <svg
                        className="animate-spin h-12 w-12 text-green-500 mx-auto mb-4"
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                    >
                        <circle
                            className="opacity-25"
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="4"
                        ></circle>
                        <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8v8H4z"
                        ></path>
                    </svg>
                    <p className="text-green-500 font-semibold text-lg">Loading Dashboard...</p>
                </div>
            </div>
        );
    }

    const userRole = session.user.role;

    return (
        <div className="flex flex-col md:flex-row min-h-screen">
            <Sidebar userRole={userRole} activePage="Patients" />
            <PatientList auth={auth} />
        </div>
    );
};

export default Dashboard;