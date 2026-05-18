'use client';

import { useSession, signOut } from 'next-auth/react';
import Link from 'next/link';
import {
    ShieldAlert,
    CreditCard,
    Home,
    AlertTriangle,
    RefreshCw,
    LogOut,
    Clock,
    Building2,
    CheckCircle2,
    Phone,
    Check,
    Star,
} from 'lucide-react';
import Loader from '@/components/Loader';

// ─── Tier plans data ──────────────────────────────────────────────────────────
const PLANS = [
    { name: 'Tier 1', price: '₹999',    doctors: 2,   technicians: 0,  receptionists: 0, pharmacists: 0,  patients: 80,    highlight: false },
    { name: 'Tier 2', price: '₹2,499',  doctors: 4,   technicians: 2,  receptionists: 2, pharmacists: 2,  patients: 500,   highlight: false },
    { name: 'Tier 3', price: '₹4,999',  doctors: 10,  technicians: 3,  receptionists: 3, pharmacists: 3,  patients: 1000,  highlight: true  },
    { name: 'Tier 4', price: '₹9,999',  doctors: 50,  technicians: 8,  receptionists: 8, pharmacists: 8,  patients: 5000,  highlight: false },
    { name: 'Tier 5', price: '₹19,999', doctors: 100, technicians: 20, receptionists: 20,pharmacists: 20, patients: 10000, highlight: false },
];

// ─── Admin page ───────────────────────────────────────────────────────────────
function AdminPage() {
    return (
        <div className="min-h-screen bg-gray-50 font-sans">
            {/* Header */}
            <div className="bg-white border-b border-gray-100 px-4 py-6">
                <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-amber-50 border border-amber-100 rounded-2xl flex items-center justify-center">
                            <ShieldAlert size={22} className="text-amber-500" />
                        </div>
                        <div>
                            <p className="text-xs font-bold text-amber-600 uppercase tracking-widest">Subscription Expired</p>
                            <h1 className="text-xl md:text-2xl font-extrabold text-gray-900 leading-tight">
                                Renew Your Plan
                            </h1>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <button
                            onClick={() => window.location.reload()}
                            className="flex items-center gap-1.5 text-sm font-semibold text-gray-600 bg-white border border-gray-200 hover:border-gray-300 px-4 py-2.5 rounded-xl transition-all"
                        >
                            <RefreshCw size={14} /> Retry
                        </button>
                        <button
                            onClick={() => signOut({ callbackUrl: '/' })}
                            className="flex items-center gap-1.5 text-sm font-semibold text-red-600 bg-red-50 border border-red-100 hover:bg-red-100 px-4 py-2.5 rounded-xl transition-all"
                        >
                            <LogOut size={14} /> Sign Out
                        </button>
                    </div>
                </div>
            </div>

            <div className="max-w-5xl mx-auto px-4 py-8 md:py-12">

                {/* Info Banner */}
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex items-start gap-4 mb-10">
                    <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center shrink-0">
                        <AlertTriangle size={18} className="text-amber-600" />
                    </div>
                    <div>
                        <p className="font-bold text-amber-900 text-sm mb-1">Your hospital's subscription has lapsed</p>
                        <p className="text-amber-700 text-xs leading-relaxed">
                            All write operations (adding staff, managing patients, scheduling appointments) are currently suspended.
                            Select a plan below to restore full access immediately.
                        </p>
                    </div>
                </div>

                {/* Plans grid */}
                <h2 className="text-lg font-extrabold text-gray-900 mb-5">Choose a Plan</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-10">
                    {PLANS.map((plan) => (
                        <div
                            key={plan.name}
                            className={`relative bg-white rounded-2xl border p-5 flex flex-col transition-all ${
                                plan.highlight
                                    ? 'border-[#019863] shadow-lg shadow-emerald-900/10'
                                    : 'border-gray-100 shadow-sm hover:shadow-md hover:border-gray-200'
                            }`}
                        >
                            {plan.highlight && (
                                <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#019863] text-white text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full flex items-center gap-1 whitespace-nowrap">
                                    <Star size={9} fill="white" /> Most Popular
                                </div>
                            )}

                            <p className={`text-[10px] font-black uppercase tracking-widest mb-2 ${plan.highlight ? 'text-[#019863]' : 'text-gray-400'}`}>
                                {plan.name}
                            </p>
                            <p className="text-2xl font-black text-gray-900 mb-0.5">{plan.price}</p>
                            <p className="text-[11px] text-gray-400 font-medium mb-4">/month + taxes</p>

                            <div className="space-y-1.5 text-xs text-gray-600 flex-1 mb-5">
                                {[
                                    `${plan.doctors} Doctors`,
                                    `${plan.technicians} Technicians`,
                                    `${plan.receptionists} Receptionists`,
                                    `${plan.pharmacists} Pharmacists`,
                                    `${plan.patients.toLocaleString()} Patients`,
                                ].map((feat) => (
                                    <p key={feat} className="flex items-center gap-2">
                                        <Check size={12} className={plan.highlight ? 'text-[#019863]' : 'text-gray-400'} />
                                        {feat}
                                    </p>
                                ))}
                            </div>

                            <button
                                onClick={() => alert('Recharge flow coming soon!')}
                                className={`w-full py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                                    plan.highlight
                                        ? 'bg-[#019863] hover:bg-[#017a50] text-white shadow-md shadow-emerald-900/15'
                                        : 'bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200'
                                }`}
                            >
                                <CreditCard size={13} />
                                Recharge
                            </button>
                        </div>
                    ))}
                </div>

                {/* Footer */}
                <div className="bg-white border border-gray-100 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
                    <div>
                        <p className="font-bold text-gray-900 text-sm">Need a custom enterprise plan?</p>
                        <p className="text-gray-500 text-xs mt-0.5">Contact our team for volume pricing and extended support.</p>
                    </div>
                    <Link
                        href="/"
                        className="flex items-center gap-2 text-sm font-semibold text-gray-600 bg-gray-50 border border-gray-200 hover:bg-gray-100 px-5 py-2.5 rounded-xl transition-all"
                    >
                        <Home size={15} /> Go Home
                    </Link>
                </div>
            </div>
        </div>
    );
}

// ─── Staff page (doctor / technician / receptionist / pharmacist) ──────────────
function StaffPage({ role }) {
    const roleLabels = {
        doctor: 'Doctor',
        technician: 'Technician',
        receptionist: 'Receptionist',
        pharmacist: 'Pharmacist',
    };

    const roleColors = {
        doctor:       { bg: 'bg-blue-50',   border: 'border-blue-100',   icon: 'text-blue-600',   badge: 'bg-blue-100 text-blue-700' },
        technician:   { bg: 'bg-red-50',    border: 'border-red-100',    icon: 'text-red-600',    badge: 'bg-red-100 text-red-700'   },
        receptionist: { bg: 'bg-pink-50',   border: 'border-pink-100',   icon: 'text-pink-600',   badge: 'bg-pink-100 text-pink-700' },
        pharmacist:   { bg: 'bg-violet-50', border: 'border-violet-100', icon: 'text-violet-600', badge: 'bg-violet-100 text-violet-700' },
    };

    const c = roleColors[role] || roleColors.doctor;
    const label = roleLabels[role] || 'Staff Member';

    return (
        <div className="min-h-screen bg-gray-50 font-sans flex flex-col items-center justify-center px-4 py-12">
            <div className="w-full max-w-md">

                {/* Icon + badge */}
                <div className="flex flex-col items-center mb-8">
                    <div className={`w-20 h-20 ${c.bg} border ${c.border} rounded-3xl flex items-center justify-center mb-4 shadow-sm`}>
                        <ShieldAlert size={36} className={c.icon} />
                    </div>
                    <span className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest px-3 py-1.5 rounded-full ${c.badge}`}>
                        <Building2 size={11} /> {label} Portal
                    </span>
                </div>

                {/* Card */}
                <div className="bg-white border border-gray-100 rounded-3xl p-7 md:p-9 shadow-sm text-center">
                    <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 leading-tight mb-3">
                        Hospital Subscription<br />
                        <span className="text-amber-500">Expired</span>
                    </h1>
                    <p className="text-gray-500 text-sm leading-relaxed mb-7">
                        The hospital's Time-matters subscription has lapsed. All write
                        operations are suspended until your administrator renews the plan.
                    </p>

                    {/* Info steps */}
                    <div className="space-y-2.5 text-left mb-8">
                        {[
                            { icon: Clock,         text: 'Subscription period has ended for your hospital.' },
                            { icon: Phone,         text: 'Contact your hospital administrator to recharge.'  },
                            { icon: CheckCircle2,  text: 'Full access will be restored immediately after renewal.' },
                        ].map(({ icon: Icon, text }, i) => (
                            <div key={i} className="flex items-start gap-3 bg-gray-50 border border-gray-100 rounded-xl px-4 py-3">
                                <div className="w-7 h-7 rounded-lg bg-amber-50 border border-amber-100 flex items-center justify-center shrink-0 mt-0.5">
                                    <Icon size={13} className="text-amber-500" />
                                </div>
                                <p className="text-gray-600 text-sm leading-snug">{text}</p>
                            </div>
                        ))}
                    </div>

                    {/* Actions */}
                    <div className="flex gap-3">
                        <button
                            onClick={() => window.location.reload()}
                            className="flex-1 flex items-center justify-center gap-2 bg-gray-50 hover:bg-gray-100 border border-gray-200 text-gray-700 px-4 py-3 rounded-xl text-sm font-semibold transition-all"
                        >
                            <RefreshCw size={15} /> Retry
                        </button>
                        <button
                            onClick={() => signOut({ callbackUrl: '/' })}
                            className="flex-1 flex items-center justify-center gap-2 bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 px-4 py-3 rounded-xl text-sm font-semibold transition-all"
                        >
                            <LogOut size={15} /> Sign Out
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

// ─── Patient page ─────────────────────────────────────────────────────────────
function PatientPage() {
    return (
        <div className="min-h-screen bg-gray-50 font-sans flex flex-col items-center justify-center px-4 py-12">
            <div className="w-full max-w-sm text-center">

                {/* Icon */}
                <div className="flex justify-center mb-7">
                    <div className="w-20 h-20 bg-orange-50 border border-orange-100 rounded-3xl flex items-center justify-center shadow-sm">
                        <AlertTriangle size={36} className="text-orange-500" />
                    </div>
                </div>

                {/* Card */}
                <div className="bg-white border border-gray-100 rounded-3xl p-7 md:p-9 shadow-sm">
                    <p className="text-[11px] font-black uppercase tracking-widest text-orange-500 mb-3">Hospital Status</p>
                    <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 leading-tight mb-4">
                        Hospital Not Yet<br />
                        <span className="text-orange-500">Active</span>
                    </h1>
                    <p className="text-gray-500 text-sm leading-relaxed mb-7">
                        This hospital is not yet active on <span className="font-bold text-gray-900">Time-matters</span>.
                        You can still visit your dashboard to see existing appointments.
                    </p>

                    {/* Status pills */}
                    <div className="flex flex-wrap gap-2 justify-center mb-8">
                        <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-100 text-emerald-700">
                            Dashboard Active ✓
                        </span>
                        <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-100 text-emerald-700">
                            Prescriptions Visible ✓
                        </span>
                        <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-red-50 border border-red-100 text-red-600">
                            Registration Paused ✗
                        </span>
                    </div>

                    <Link
                        href="/Dashboard"
                        className="flex items-center justify-center gap-2 w-full bg-[#019863] hover:bg-[#017a50] text-white font-bold text-sm py-3.5 rounded-xl transition-all shadow-md shadow-emerald-900/10 active:scale-[0.98]"
                    >
                        <Home size={17} />
                        Go to My Dashboard
                    </Link>
                </div>
            </div>
        </div>
    );
}

// ─── Root export ──────────────────────────────────────────────────────────────
export default function SubscriptionExpiredPage() {
    const { data: session, status } = useSession();

    if (status === 'loading') {
        return <Loader variant="fullpage" message="Verifying access..." />;
    }

    const role = session?.user?.role;

    if (role === 'admin')   return <AdminPage />;
    if (role === 'patient') return <PatientPage />;
    if (['doctor', 'technician', 'receptionist', 'pharmacist'].includes(role)) {
        return <StaffPage role={role} />;
    }

    // Fallback for unauthenticated / unknown roles
    return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 font-sans">
            <div className="bg-white border border-gray-100 rounded-3xl p-8 max-w-sm w-full text-center shadow-sm">
                <div className="w-16 h-16 bg-red-50 border border-red-100 rounded-2xl flex items-center justify-center mx-auto mb-5">
                    <ShieldAlert size={28} className="text-red-500" />
                </div>
                <h1 className="text-xl font-extrabold text-gray-900 mb-3">Subscription Inactive</h1>
                <p className="text-gray-500 text-sm mb-6 leading-relaxed">
                    The hospital's subscription has expired or is currently inactive.
                </p>
                <Link
                    href="/"
                    className="flex items-center justify-center gap-2 w-full bg-gray-900 hover:bg-gray-800 text-white font-semibold text-sm py-3 rounded-xl transition-all"
                >
                    <Home size={16} /> Return Home
                </Link>
            </div>
        </div>
    );
}
