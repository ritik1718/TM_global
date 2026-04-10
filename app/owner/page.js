'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSession, signIn, signOut } from 'next-auth/react';
import Link from 'next/link';
import { User, ClipboardList, Stethoscope, Settings, UserPlus, Pill, Edit, BarChart3, Monitor, EyeOff, Eye, CheckSquare, Brain, CalendarClock, Check, X, ChevronLeft, Clock, Zap, Sparkles, Users } from "lucide-react";
import moment from 'moment';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/AdminSidebar';
import Loader from '@/components/Loader';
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

    // Smart Scheduler state
    const [showScheduler, setShowScheduler] = useState(false);
    const [schedulerConfig, setSchedulerConfig] = useState({
        scheduleDate: moment().add(1, 'days').format('YYYY-MM-DD'),
        startTime: '09:00',
        maxPatients: 10,
        workingHours: 2,
        gapMinutes: 15,
    });
    const [scheduledSlots, setScheduledSlots] = useState([]);
    const [schedulerStep, setSchedulerStep] = useState('config');
    const [doctorData, setDoctorData] = useState(null);
    const [submitProgress, setSubmitProgress] = useState({ current: 0, total: 0 });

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

    // Fetch doctor data for scheduler defaults
    useEffect(() => {
        const fetchDoctorData = async () => {
            if (status === 'authenticated' && session?.user?.email && hospCode) {
                try {
                    const res = await fetch(`/api/get-single-dr/${hospCode}/${encodeURIComponent(session.user.email)}`);
                    if (res.ok) {
                        const data = await res.json();
                        if (data.success && data.data) {
                            setDoctorData(data.data);
                            setDrName(data.data.name);
                            // Set scheduler defaults from doctor availability
                            if (data.data.availability?.timeSlots?.[0]) {
                                const startTime = data.data.availability.timeSlots[0].split('-')[0];
                                if (startTime) {
                                    setSchedulerConfig(prev => ({ ...prev, startTime }));
                                }
                            }
                        }
                    }
                } catch (error) {
                    console.error("Error fetching doctor data:", error);
                }
            }
        };
        fetchDoctorData();
    }, [status, session, hospCode]);

    // Function to calculate age from DOB
    const calculateAge = (dob) => {
        if (!dob) return 'N/A';
        const birthDate = moment(dob);
        const today = moment();
        return today.diff(birthDate, 'years');
    };

    // ===================== SMART SCHEDULER FUNCTIONS =====================

    // Generate schedule using priority algorithm
    const generateSchedule = (config) => {
        const { scheduleDate, startTime, maxPatients, workingHours, gapMinutes } = config;

        // Get eligible patients (Not Approved and Approved)
        const eligible = patients.filter(p => p.appointmentStatus === "Not Approved" || p.appointmentStatus === "Approved");

        if (eligible.length === 0) {
            toast.info("No pending patients available to schedule.");
            return [];
        }

        // Calculate how many slots available
        const totalMinutes = workingHours * 60;
        const maxFittable = Math.floor(totalMinutes / gapMinutes);
        const limit = Math.min(maxPatients, maxFittable, eligible.length);

        if (limit <= 0) {
            toast.error("Cannot fit any appointments with current settings.");
            return [];
        }

        // Score each patient
        const now = moment();
        const scheduleMoment = moment(scheduleDate);

        const scored = eligible.map(patient => {
            const regDate = moment(patient.date || patient.createdAt);
            const daysSinceReg = Math.max(0, now.diff(regDate, 'days'));

            const preferredMatch = patient.PatientDate?.some(d =>
                moment(d).isSame(scheduleMoment, 'day')
            ) || false;

            const hasBeenRescheduled = (patient.Pdate && patient.Pdate.length > 0) || false;

            const age = calculateAge(patient.dob);
            const numericAge = typeof age === 'number' ? age : 0;

            const score = (daysSinceReg * 10)
                + (preferredMatch ? 500 : 0)
                + (hasBeenRescheduled ? 200 : 0)
                + numericAge;

            return { patient, score, daysSinceReg, preferredMatch, hasBeenRescheduled, age: numericAge };
        });

        // Sort by score descending; ties broken by earlier registration
        scored.sort((a, b) => {
            if (b.score !== a.score) return b.score - a.score;
            return moment(a.patient.date).valueOf() - moment(b.patient.date).valueOf();
        });

        // Take top N
        const selected = scored.slice(0, limit);

        // Assign time slots
        const [startH, startM] = startTime.split(':').map(Number);
        const baseTime = moment(scheduleDate).hour(startH).minute(startM);

        return selected.map((item, index) => ({
            patient: item.patient,
            assignedDate: moment(scheduleDate).format('YYYY-MM-DD'),
            assignedTime: moment(baseTime).add(index * gapMinutes, 'minutes').format('HH:mm'),
            selected: true,
            priorityScore: item.score,
            preferredMatch: item.preferredMatch,
            hasBeenRescheduled: item.hasBeenRescheduled,
            daysSinceReg: item.daysSinceReg,
            age: item.age,
        }));
    };

    // Run the scheduler
    const handleRunScheduler = () => {
        const slots = generateSchedule(schedulerConfig);
        if (slots.length > 0) {
            setScheduledSlots(slots);
            setSchedulerStep('review');
        }
    };

    // Toggle individual slot selection
    const toggleSlotSelection = (index) => {
        setScheduledSlots(prev => prev.map((slot, i) =>
            i === index ? { ...slot, selected: !slot.selected } : slot
        ));
    };

    // Toggle all slots
    const toggleAllSlots = (selectAll) => {
        setScheduledSlots(prev => prev.map(slot => ({ ...slot, selected: selectAll })));
    };

    // Submit scheduled appointments
    const handleSubmitSchedule = async () => {
        const selectedSlots = scheduledSlots.filter(s => s.selected);
        if (selectedSlots.length === 0) {
            toast.error("No patients selected for scheduling.");
            return;
        }

        setSchedulerStep('submitting');
        setSubmitProgress({ current: 0, total: selectedSlots.length });

        let successCount = 0;
        let failCount = 0;

        for (let i = 0; i < selectedSlots.length; i++) {
            const slot = selectedSlots[i];
            try {
                const res = await fetch(`/api/customerdate/${hospCode}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        email: slot.patient.email,
                        date: slot.assignedDate,
                        time: slot.assignedTime,
                        appointmentStatus: "Approved"
                    }),
                });
                const data = await res.json();
                if (data.error) {
                    failCount++;
                } else {
                    successCount++;
                }
            } catch (error) {
                console.error(`Failed to schedule ${slot.patient.name}:`, error);
                failCount++;
            }
            setSubmitProgress({ current: i + 1, total: selectedSlots.length });
        }

        if (successCount > 0) {
            toast.success(`Successfully scheduled ${successCount} patient${successCount > 1 ? 's' : ''}!`);
        }
        if (failCount > 0) {
            toast.error(`Failed to schedule ${failCount} patient${failCount > 1 ? 's' : ''}.`);
        }

        // Refresh and reset
        fetchPatients();
        setTimeout(() => {
            setShowScheduler(false);
            setSchedulerStep('config');
            setScheduledSlots([]);
        }, 2000);
    };

    // ===================== END SCHEDULER FUNCTIONS =====================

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

    // ===================== SMART SCHEDULER UI =====================
    const renderSchedulerPanel = () => {
        if (!showScheduler) return null;
        const eligibleCount = patients.filter(p => p.appointmentStatus === "Not Approved" || p.appointmentStatus === "Approved").length;
        const canSchedule = Math.min(schedulerConfig.maxPatients, Math.floor((schedulerConfig.workingHours * 60) / schedulerConfig.gapMinutes));
        const endTime = moment(schedulerConfig.scheduleDate + ' ' + schedulerConfig.startTime).add(schedulerConfig.workingHours, 'hours').format('HH:mm');

        return (
            <div
                className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
                onClick={(e) => { if (e.target === e.currentTarget) { setShowScheduler(false); setSchedulerStep('config'); setScheduledSlots([]); }}}
            >
                <style>{`@keyframes schedulerSlideUp { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }`}</style>
                <div
                    className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col"
                    style={{ animation: 'schedulerSlideUp 0.3s ease-out' }}
                >
                    {/* Gradient Header */}
                    <div className="bg-gradient-to-r from-[#019863] to-[#01b075] px-6 py-5 flex items-center justify-between flex-shrink-0">
                        <div className="flex items-center gap-3">
                            <div className="bg-white/20 p-2.5 rounded-xl backdrop-blur-sm">
                                <Brain className="text-white" size={24} />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold text-white tracking-tight">Smart Scheduler</h2>
                                <p className="text-green-100 text-sm">
                                    {schedulerStep === 'config' && `${eligibleCount} pending patient${eligibleCount !== 1 ? 's' : ''} available`}
                                    {schedulerStep === 'review' && 'Review & confirm schedule'}
                                    {schedulerStep === 'submitting' && 'Applying schedule...'}
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={() => { setShowScheduler(false); setSchedulerStep('config'); setScheduledSlots([]); }}
                            className="text-white/80 hover:text-white hover:bg-white/10 p-2 rounded-lg transition-all"
                        >
                            <X size={20} />
                        </button>
                    </div>

                    {/* Content Area */}
                    <div className="overflow-y-auto flex-1 p-6">
                        {/* ====== CONFIG STEP ====== */}
                        {schedulerStep === 'config' && (
                            <div className="space-y-6">
                                {/* Info box */}
                                <div className="bg-green-50/70 border border-green-200 rounded-xl p-4">
                                    <div className="flex items-center gap-2 mb-2">
                                        <Sparkles size={18} className="text-[#019863]" />
                                        <h3 className="font-semibold text-green-800">How it works</h3>
                                    </div>
                                    <p className="text-green-700 text-sm leading-relaxed">
                                        The scheduler prioritizes patients based on: registration date (first-come first-served),
                                        preferred appointment dates, rescheduling history, and age. Configure your session and generate
                                        the optimal schedule with one click.
                                    </p>
                                </div>

                                {/* Config inputs */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            <CalendarClock size={14} className="inline mr-1" /> Schedule Date
                                        </label>
                                        <input type="date" className="w-full border border-gray-300 rounded-lg px-3 py-2.5 focus:ring-2 focus:ring-[#019863] focus:border-[#019863] transition-all" value={schedulerConfig.scheduleDate} onChange={(e) => setSchedulerConfig(prev => ({ ...prev, scheduleDate: e.target.value }))} />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            <Clock size={14} className="inline mr-1" /> Start Time
                                        </label>
                                        <input type="time" className="w-full border border-gray-300 rounded-lg px-3 py-2.5 focus:ring-2 focus:ring-[#019863] focus:border-[#019863] transition-all" value={schedulerConfig.startTime} onChange={(e) => setSchedulerConfig(prev => ({ ...prev, startTime: e.target.value }))} />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            <Users size={14} className="inline mr-1" /> Max Patients
                                        </label>
                                        <input type="number" min="1" max="50" className="w-full border border-gray-300 rounded-lg px-3 py-2.5 focus:ring-2 focus:ring-[#019863] focus:border-[#019863] transition-all" value={schedulerConfig.maxPatients} onChange={(e) => setSchedulerConfig(prev => ({ ...prev, maxPatients: parseInt(e.target.value) || 1 }))} />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            <Clock size={14} className="inline mr-1" /> Working Hours
                                        </label>
                                        <input type="number" min="0.5" max="12" step="0.5" className="w-full border border-gray-300 rounded-lg px-3 py-2.5 focus:ring-2 focus:ring-[#019863] focus:border-[#019863] transition-all" value={schedulerConfig.workingHours} onChange={(e) => setSchedulerConfig(prev => ({ ...prev, workingHours: parseFloat(e.target.value) || 1 }))} />
                                    </div>
                                    <div className="md:col-span-2">
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            <Zap size={14} className="inline mr-1" /> Gap Between Patients (minutes)
                                        </label>
                                        <input type="number" min="5" max="120" step="5" className="w-full border border-gray-300 rounded-lg px-3 py-2.5 focus:ring-2 focus:ring-[#019863] focus:border-[#019863] transition-all" value={schedulerConfig.gapMinutes} onChange={(e) => setSchedulerConfig(prev => ({ ...prev, gapMinutes: parseInt(e.target.value) || 5 }))} />
                                    </div>
                                </div>

                                {/* Session preview */}
                                <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                                    <h4 className="font-medium text-gray-700 mb-3">Session Preview</h4>
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-center">
                                        <div className="bg-white rounded-lg p-3 border border-green-100 shadow-sm">
                                            <p className="text-2xl font-bold text-[#019863]">{eligibleCount}</p>
                                            <p className="text-xs text-gray-500 mt-1">Pending</p>
                                        </div>
                                        <div className="bg-white rounded-lg p-3 border border-green-100 shadow-sm">
                                            <p className="text-2xl font-bold text-[#01b075]">{Math.min(canSchedule, eligibleCount)}</p>
                                            <p className="text-xs text-gray-500 mt-1">Will Schedule</p>
                                        </div>
                                        <div className="bg-white rounded-lg p-3 border border-green-100 shadow-sm">
                                            <p className="text-2xl font-bold text-gray-700">{schedulerConfig.startTime}</p>
                                            <p className="text-xs text-gray-500 mt-1">Start</p>
                                        </div>
                                        <div className="bg-white rounded-lg p-3 border border-green-100 shadow-sm">
                                            <p className="text-2xl font-bold text-gray-700">{endTime}</p>
                                            <p className="text-xs text-gray-500 mt-1">End</p>
                                        </div>
                                    </div>
                                </div>

                                {/* Generate button */}
                                <button
                                    onClick={handleRunScheduler}
                                    disabled={eligibleCount === 0}
                                    className="w-full py-3 bg-[#019863] text-white font-semibold rounded-xl hover:bg-[#017a4f] disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg hover:shadow-xl flex items-center justify-center gap-2 text-lg"
                                >
                                    <Sparkles size={20} />
                                    Generate Schedule
                                </button>
                            </div>
                        )}

                        {/* ====== REVIEW STEP ====== */}
                        {schedulerStep === 'review' && (
                            <div className="space-y-4">
                                {/* Summary bar */}
                                <div className="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-xl p-4">
                                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                                        <div>
                                            <h3 className="font-semibold text-green-800">
                                                {scheduledSlots.length} patient{scheduledSlots.length !== 1 ? 's' : ''} scheduled for {moment(schedulerConfig.scheduleDate).format('ddd, DD MMM YYYY')}
                                            </h3>
                                            <p className="text-green-700 text-sm">
                                                {schedulerConfig.startTime} — {scheduledSlots.length > 0 ? scheduledSlots[scheduledSlots.length - 1].assignedTime : ''} &bull; {scheduledSlots.filter(s => s.selected).length} selected
                                            </p>
                                        </div>
                                        <div className="flex gap-2">
                                            <button onClick={() => toggleAllSlots(true)} className="text-sm px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium">
                                                Select All
                                            </button>
                                            <button onClick={() => toggleAllSlots(false)} className="text-sm px-3 py-1.5 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors font-medium">
                                                Deselect All
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {/* Patient Cards */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    {scheduledSlots.map((slot, index) => (
                                        <div
                                            key={slot.patient._id || slot.patient.email}
                                            onClick={() => toggleSlotSelection(index)}
                                            className={`relative cursor-pointer rounded-xl border-2 p-4 transition-all duration-200 hover:shadow-md ${slot.selected ? 'border-green-500 bg-green-50/50 shadow-sm' : 'border-gray-200 bg-gray-50/50 opacity-60'}`}
                                        >
                                            {/* Selection circle */}
                                            <div className="absolute top-3 right-3">
                                                {slot.selected ? (
                                                    <div className="w-7 h-7 bg-green-500 rounded-full flex items-center justify-center shadow-sm">
                                                        <Check size={16} className="text-white" />
                                                    </div>
                                                ) : (
                                                    <div className="w-7 h-7 border-2 border-gray-300 rounded-full bg-white"></div>
                                                )}
                                            </div>

                                            {/* Time badge */}
                                            <div className="inline-flex items-center gap-1.5 bg-green-100 text-[#019863] text-sm font-bold px-2.5 py-1 rounded-lg mb-3">
                                                <Clock size={14} />
                                                {slot.assignedTime}
                                            </div>

                                            {/* Patient info */}
                                            <div className="flex items-center gap-3 mb-3">
                                                <img
                                                    src={slot.patient.profilePicture || 'https://placehold.co/40x40/E0E0E0/6C6C6C?text=P'}
                                                    alt={slot.patient.name}
                                                    className="w-11 h-11 rounded-full object-cover border-2 border-white shadow-sm"
                                                />
                                                <div className="min-w-0 flex-1 pr-8">
                                                    <p className="font-semibold text-gray-800 truncate">{slot.patient.name}</p>
                                                    <p className="text-gray-500 text-xs truncate">{slot.patient.email}</p>
                                                </div>
                                            </div>

                                            {/* Meta */}
                                            <div className="flex items-center gap-2 text-xs text-gray-600 mb-2">
                                                <span>Age: {slot.age}</span>
                                                <span>&bull;</span>
                                                <span>{slot.patient.gender}</span>
                                                <span>&bull;</span>
                                                <span>Priority: {slot.priorityScore}</span>
                                            </div>

                                            {/* Badges */}
                                            <div className="flex flex-wrap gap-1.5">
                                                {slot.preferredMatch && (
                                                    <span className="inline-flex items-center gap-1 text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">📅 Preferred Date</span>
                                                )}
                                                {slot.hasBeenRescheduled && (
                                                    <span className="inline-flex items-center gap-1 text-xs bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full font-medium">🔄 Rescheduled</span>
                                                )}
                                                {slot.daysSinceReg > 7 && (
                                                    <span className="inline-flex items-center gap-1 text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-medium">⏰ Waiting {slot.daysSinceReg}d</span>
                                                )}
                                                {slot.age >= 60 && (
                                                    <span className="inline-flex items-center gap-1 text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full font-medium">👴 Senior</span>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {/* Action bar */}
                                <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-gray-200">
                                    <button
                                        onClick={() => { setSchedulerStep('config'); setScheduledSlots([]); }}
                                        className="flex items-center justify-center gap-2 px-5 py-2.5 text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 transition-all font-medium"
                                    >
                                        <ChevronLeft size={18} /> Back
                                    </button>
                                    <button
                                        onClick={() => { setShowScheduler(false); setSchedulerStep('config'); setScheduledSlots([]); }}
                                        className="flex items-center justify-center gap-2 px-5 py-2.5 text-red-700 bg-red-50 border border-red-200 rounded-xl hover:bg-red-100 transition-all font-medium"
                                    >
                                        <X size={18} /> Reject All
                                    </button>
                                    <button
                                        onClick={handleSubmitSchedule}
                                        disabled={scheduledSlots.filter(s => s.selected).length === 0}
                                        className="flex-1 flex items-center justify-center gap-2 px-5 py-2.5 bg-gradient-to-r from-green-600 to-emerald-600 text-white font-semibold rounded-xl hover:from-green-700 hover:to-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg hover:shadow-xl"
                                    >
                                        <Check size={18} /> Confirm & Approve ({scheduledSlots.filter(s => s.selected).length})
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* ====== SUBMITTING STEP ====== */}
                        {schedulerStep === 'submitting' && (
                            <div className="flex flex-col items-center justify-center py-16 space-y-6">
                                {submitProgress.current < submitProgress.total ? (
                                    <Loader variant="section" color="green" size="lg" message="Scheduling Appointments..." />
                                ) : (
                                    <div className="w-20 h-20 rounded-full bg-[#019863] flex items-center justify-center shadow-xl">
                                        <Check size={36} className="text-white" />
                                    </div>
                                )}
                                {submitProgress.current >= submitProgress.total && (
                                    <h3 className="text-xl font-bold text-green-700">Schedule Complete!</h3>
                                )}
                                <p className="text-gray-500">
                                    {submitProgress.current} / {submitProgress.total} patients processed
                                </p>
                                <div className="w-full max-w-sm bg-gray-200 rounded-full h-3 overflow-hidden">
                                    <div
                                        className="h-full bg-[#019863] rounded-full transition-all duration-500 ease-out"
                                        style={{ width: `${submitProgress.total > 0 ? (submitProgress.current / submitProgress.total) * 100 : 0}%` }}
                                    ></div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    };
    // ===================== END SCHEDULER UI =====================

    // Loading state
    if (status === 'loading' || hospCodeLoading) {
        return (
            <div className="flex-1 p-4 md:p-6 bg-gray-50">
                <Loader variant="section" color="green" size="lg" message="Loading patients..." />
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
            {renderSchedulerPanel()}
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
                    <button
                        onClick={() => setShowScheduler(true)}
                        className="flex items-center gap-2 bg-[#019863] text-white px-4 py-2 rounded-md hover:bg-[#017a4f] transition-all duration-200 shadow-md hover:shadow-lg"
                    >
                        <Brain size={18} />
                        Smart Schedule
                    </button>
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
        return <Loader variant="fullpage" color="green" message="Loading Dashboard..." />;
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