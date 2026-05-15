'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSession, signIn, signOut } from 'next-auth/react';
import Link from 'next/link';
// Import CalendarPlus icon for the new button
import { User, ClipboardList, Stethoscope, Settings, UserPlus, Pill, Edit, BarChart3, Monitor, EyeOff, Eye, CheckSquare, CalendarPlus } from "lucide-react";
import moment from 'moment';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useRouter } from 'next/navigation';

// Sidebar Component
const Sidebar = ({ auth, userRole }) => {
    return (
        <div className="w-full md:w-64 bg-gray-100 p-4 md:min-h-screen">
            <h2 className="text-xl font-bold mb-6 text-center md:text-left">MediCare</h2>
            <ul className="flex flex-row md:flex-col justify-around md:justify-start overflow-x-auto md:space-y-4">
                <Link href={"/owner"}>
                    <li className="flex items-center md:space-x-2 text-gray-700 hover:bg-gray-200 p-2 rounded transition-colors">
                        <User size={18} /> <span className="hidden md:inline">Patients</span>
                    </li>
                </Link>
                <Link href={"/appointments"}>
                    <li className="flex items-center md:space-x-2 text-gray-700 hover:bg-gray-200 p-2 rounded transition-colors">
                        <ClipboardList size={18} /> <span className="hidden md:inline">Appointments</span>
                    </li>
                </Link>
               {auth && userRole == 'admin' &&   <Link href={"/add-dr"}>
                    <li className="flex items-center md:space-x-2 text-gray-700 hover:bg-gray-200 p-2 rounded transition-colors bg-gray-200">
                        <UserPlus size={18} /> <span className="hidden md:inline">Add Doctor</span>
                    </li>
                </Link> }
               { auth && userRole == 'admin'&& <Link href={"/manage-doctors"}>
                    <li className="flex items-center md:space-x-2 text-gray-700 hover:bg-gray-200 p-2 rounded transition-colors">
                        <Stethoscope size={18} /> <span className="hidden md:inline">Manage Doctors</span>
                    </li>
                </Link>  }
                <Link href={"/setting"}>
                    <li className="flex items-center md:space-x-2 text-gray-700 hover:bg-gray-200 p-2 rounded transition-colors">
                        <Edit size={18} /> <span className="hidden md:inline">Update Prescription</span>
                    </li>
                </Link>
            </ul>
        </div>
    );
};

// PatientList Component
const PatientList = ({ auth }) => {
    const [patients, setPatients] = useState([]);
    const [dateTime, setDateTime] = useState({});
    const { data: session, status } = useSession();
    const [drName, setDrName] = useState('');
    const [hideCanceled, setHideCanceled] = useState(false);
    
    // --- NEW: State to manage the loading status of sending an invite ---
    const [isSendingInvite, setIsSendingInvite] = useState(null); // Will hold the email of the patient being invited
    
    const router = useRouter();

    // Callback to fetch all patient data
    const fetchPatients = useCallback(async () => {
        if (status === 'authenticated' && session?.user?.email && process.env.NEXT_PUBLIC_HOSPCODE) {
            try {
                const apiUrl = `${process.env.NEXT_PUBLIC_API_HOST}/api/get-patients?HospCode=${process.env.NEXT_PUBLIC_HOSPCODE}&doctorEmail=${encodeURIComponent(session.user.email)}`;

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
    }, [session, status]);

    // Effect to fetch patients when session status changes
    useEffect(() => {
        if (status === 'loading') return;
        if (status === 'authenticated') {
            fetchPatients();
        }
    }, [status, fetchPatients]);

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

    // --- NEW: Function to send the calendar invitation ---
   // Corrected function to send the calendar invitation

const sendCalendarInvite = async (patientEmail) => {
    setIsSendingInvite(patientEmail); 
    toast.info("Sending calendar invitation...");

    try {
        // --- FIX: Add the HospCode to the URL ---
        const hospCode = process.env.NEXT_PUBLIC_HOSPCODE;
        if (!hospCode) {
            throw new Error("Hospital code is not configured.");
        }

        const res = await fetch(`/api/appointments/send-invite/${hospCode}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            // The body is already correct
            body: JSON.stringify({ patientEmail }),
        });

        const result = await res.json();
        if (!res.ok) {
            throw new Error(result.error || "Failed to send invitation.");
        }
        toast.success(result.message);
    } catch (error) {
        console.error("Error sending invite:", error);
        toast.error(`Error: ${error.message}`);
    } finally {
        setIsSendingInvite(null);
    }
};

    // --- MODIFIED: postDate function to automatically send invite after saving ---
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
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_HOST}/api/customerdate/${process.env.NEXT_PUBLIC_HOSPCODE}`, {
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
                await fetchPatients(); // Wait for patient list to refresh
                
                // --- NEW: Automatically send the calendar invite after a successful save ---
                await sendCalendarInvite(email);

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
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_HOST}/api/cancleAppointment/${process.env.NEXT_PUBLIC_HOSPCODE}/${encodeURIComponent(email)}`, {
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
    
    // **NEW FUNCTION** to close an appointment and set status to "ALLDONE"
    const closeAppointment = async (email) => {
        if (!window.confirm("Are you sure you want to close this appointment? This patient will be removed from your active list.")) {
            return;
        }
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_HOST}/api/All-done-status/${process.env.NEXT_PUBLIC_HOSPCODE}/${encodeURIComponent(email)}`, {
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
                fetchPatients(); // Refresh the list to remove the patient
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
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_HOST}/api/${process.env.NEXT_PUBLIC_HOSPCODE}/${encodeURIComponent(email)}`, {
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

    // **UPDATED** Filter and sort patients
    const sortedPatients = useMemo(() => {
        // First, filter out any patients whose appointment status is "ALLDONE"
        let filtered = patients.filter(p => p.appointmentStatus !== "ALLDONE");
        
        const today = moment().startOf('day');
        const tomorrow = moment().add(1, 'days').startOf('day');

        const approvedPatients = filtered.filter(p => p.appointmentStatus === "Approved");
        const notApprovedPatients = filtered.filter(p => p.appointmentStatus === "Not Approved");
        const canceledPatients = filtered.filter(p => p.appointmentStatus === "CANCELED");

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
            canceledPatients
        };
    }, [patients, hideCanceled]);

    // **UPDATED** renderPatientCard function
    const renderPatientCard = (item, isAppointmentSection = false) => {
        // FIX 1: Add PatientDate to this line
        const { name, email, phone, gender, dob, profilePicture, appointmentStatus, Pdate, Ptime, PatientDate } = item;
        const age = calculateAge(dob);
        
        const currentDateTime = dateTime[email] || {};
        const displayDate = currentDateTime.date !== undefined ? currentDateTime.date : (Pdate && Pdate.length > 0 ? moment(Pdate[Pdate.length - 1]).format('YYYY-MM-DD') : '');
        const displayTime = currentDateTime.time !== undefined ? currentDateTime.time : (Ptime && Ptime.length > 0 ? Ptime[Ptime.length - 1] : '');

        return (
            <div key={item._id || email} className="p-4 border rounded-lg bg-white shadow-sm">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center space-y-4 md:space-y-0">
                    <div className="flex items-start md:items-center space-x-4">
                        <img src={profilePicture || 'https://placehold.co/48x48/E0E0E0/6C6C6C?text=P'} alt={name} className="w-12 h-12 rounded-full object-cover" />
                        <div>
                            <p className="font-semibold text-gray-800">{name}</p>
                            <p className="text-gray-500 text-sm break-all">{email} &bull; {phone}</p>
                            <p className="text-gray-600 text-sm">
                                Age: {age} &bull; Gender: {gender} &bull; Status: <span className={`font-medium ${appointmentStatus === 'Approved' ? 'text-green-600' : appointmentStatus === 'Not Approved' ? 'text-orange-600' : 'text-red-600'}`}>{appointmentStatus}</span>
                            </p>

                            {/* FIX 2: Add this block to display the preferred dates */}
                            {PatientDate && PatientDate.length > 0 && (
                                <p className="text-sm mt-1">
                                    <span className="font-semibold text-gray-700">Preferred Dates: </span>
                                    <span className="text-blue-600 font-medium">
                                        {PatientDate.map(date => moment(date).format('DD MMM YYYY')).join(' | ')}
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
                    <div className="flex flex-col md:flex-row space-y-2 md:space-y-0 md:space-x-2 w-full md:w-auto">
                        <Link href={`/PatientDashboard/${encodeURIComponent(email)}`} className="w-full md:w-auto">
                            <button className="w-full md:w-auto flex items-center gap-2 px-3 py-1 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-100 transition-colors duration-200">
                                <Monitor size={18} /> Patient
                            </button>
                        </Link>
                        {appointmentStatus === 'Approved' ? (
                            <Link href={`/prescription/${encodeURIComponent(email)}`} className="w-full md:w-auto">
                                <button className="w-full md:w-auto flex items-center gap-2 px-3 py-1 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-100 transition-colors duration-200">
                                    <Pill size={18} /> <span className="hidden md:inline">Prescription</span>
                                </button>
                            </Link>
                        ) : (
                            <button 
                                onClick={() => toast.error('Please approve the patient first before giving a prescription.')}
                                className="w-full md:w-auto flex items-center gap-2 px-3 py-1 border border-gray-300 rounded-md text-gray-700 hover:bg-red-50 hover:text-red-600 transition-colors duration-200"
                            >
                                <Pill size={18} /> <span className="hidden md:inline">Prescription</span>
                            </button>
                        )}
                        <Link href={`/editCustomer/${encodeURIComponent(email)}`} className="w-full md:w-auto">
                            <button className="w-full md:w-auto flex items-center justify-center gap-2 px-3 py-1 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-100 focus:ring-2 focus:ring-gray-300 transition-colors duration-200">
                                <Edit size={18} /> <span className="hidden md:inline">Edit</span>
                            </button>
                        </Link>
                    </div>
                </div>
                {appointmentStatus === "Not Approved" && (
                    <div className="mt-4 flex flex-col md:flex-row items-start md:items-center space-y-4 md:space-y-0 md:space-x-4 border-t border-gray-200 pt-4">
                        <div className="w-full md:w-auto flex-1">
                            <label htmlFor={`appointment-date-${item._id}`} className="block md:inline text-sm text-gray-600 mb-1 md:mb-0 md:mr-2">Appointment Date:</label>
                            <input
                                type="date"
                                id={`appointment-date-${item._id}`}
                                className="w-full md:w-auto border border-gray-300 rounded-md px-2 py-1 text-sm focus:ring-blue-500 focus:border-blue-500"
                                value={displayDate}
                                onChange={(e) => handleDate(email, e.target.value)}
                            />
                        </div>
                        <div className="w-full md:w-auto flex-1">
                            <label htmlFor={`appointment-time-${item._id}`} className="block md:inline text-sm text-gray-600 mb-1 md:mb-0 md:mr-2">Time:</label>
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
                {appointmentStatus === "Approved" && (
                    <div className="mt-4 flex flex-col md:flex-row items-start md:items-center space-y-4 md:space-y-0 md:space-x-4 border-t border-gray-200 pt-4">
                        <div className="w-full md:w-auto flex-1">
                            <label htmlFor={`appointment-date-${item._id}`} className="block md:inline text-sm text-gray-600 mb-1 md:mb-0 md:mr-2">Appointment Date:</label>
                            <input
                                type="date"
                                id={`appointment-date-${item._id}`}
                                className="w-full md:w-auto border border-gray-300 rounded-md px-2 py-1 text-sm focus:ring-blue-500 focus:border-blue-500"
                                value={displayDate}
                                onChange={(e) => handleDate(email, e.target.value)}
                            />
                        </div>
                        <div className="w-full md:w-auto flex-1">
                            <label htmlFor={`appointment-time-${item._id}`} className="block md:inline text-sm text-gray-600 mb-1 md:mb-0 md:mr-2">Time:</label>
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
                                className="flex-1 md:flex-none px-3 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors duration-200"
                                onClick={(e) => postDate(email, e)}
                            >
                                Update
                            </button>
                            {/* --- NEW: Button to manually send/resend a calendar invite --- */}
                            <button
                                className="flex-1 md:flex-none px-3 py-1 bg-teal-500 text-white rounded-md hover:bg-teal-600 transition-colors duration-200 flex items-center justify-center gap-2 disabled:bg-gray-400"
                                onClick={() => sendCalendarInvite(email)}
                                disabled={isSendingInvite === email} // Disable button while sending
                            >
                                <CalendarPlus size={16}/>
                                {isSendingInvite === email ? 'Sending...' : 'Invite'}
                            </button>
                            <button
                                className="flex-1 md:flex-none px-3 py-1 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors duration-200 flex items-center gap-2"
                                onClick={() => closeAppointment(email)}
                            >
                                <CheckSquare size={16}/> Close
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
                            <label htmlFor={`appointment-date-${item._id}`} className="block md:inline text-sm text-gray-600 mb-1 md:mb-0 md:mr-2">Appointment Date:</label>
                            <input
                                type="date"
                                id={`appointment-date-${item._id}`}
                                className="w-full md:w-auto border border-gray-300 rounded-md px-2 py-1 text-sm focus:ring-blue-500 focus:border-blue-500"
                                value={displayDate}
                                onChange={(e) => handleDate(email, e.target.value)}
                            />
                        </div>
                        <div className="w-full md:w-auto flex-1">
                            <label htmlFor={`appointment-time-${item._id}`} className="block md:inline text-sm text-gray-600 mb-1 md:mb-0 md:mr-2">Time:</label>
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
            </div>
        );
    };

    return (
        <div className="flex-1 p-4 md:p-6 bg-gray-50">
            <ToastContainer position="top-right" autoClose={5000} hideProgressBar={false} newestOnTop={false} closeOnClick rtl={false} pauseOnFocusLoss draggable pauseOnHover />
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6">
                <h1 className="text-2xl font-bold mb-4 md:mb-0 text-gray-800">Patients</h1>
                {drName && <p className="text-lg text-gray-600">Welcome, Dr. {drName}</p>}
            </div>

            <input
                type="text"
                placeholder="Search patients..."
                className="border rounded px-3 py-2 w-full mb-6 focus:ring-blue-500 focus:border-blue-500"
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
                        <><EyeOff size={18} className="inline-block mr-1" /> Hide Canceled Appointments</>
                    ) : (
                        <><Eye size={18} className="inline-block mr-1" /> Show Canceled Appointments</>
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
        if (status === 'loading') return; // Do nothing while loading
        if (status === 'unauthenticated') {
            router.push('/'); // Redirect if not authenticated
        } else if (status === 'authenticated') {
            const isAuthorized = session.user.role === 'admin' || session.user.role === 'doctor';
            if (isAuthorized) {
                setAuth(true);
            } else {
                router.push('/'); // Redirect if not authorized
            }
        }
    }, [status, session, router]);

    if (status === 'loading' || !auth) {
        return (
            <div className="flex justify-center items-center min-h-screen bg-gray-100">
                <div className="loader ease-linear rounded-full border-8 border-t-8 border-gray-200 h-32 w-32"></div>
            </div>
        );
    }

    return (
        <div className="flex flex-col md:flex-row">
            <Sidebar auth={auth} userRole={session.user.role} />
            <PatientList auth={auth} />
        </div>
    );
};

export default Dashboard;