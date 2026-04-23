'use client';

import React, { useEffect, useState } from 'react';
import { useForm } from "react-hook-form";
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { 
    Settings, 
    Plus, 
    Save, 
    ClipboardList, 
    AlertCircle,
    ShieldCheck,
    History,
    Activity,
    Stethoscope
} from "lucide-react";
import AdminSidebar from "@/components/AdminSidebar";
import Loader from "@/components/Loader";
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// Constants for managing the form size
const INITIAL_MENUS = 5; 
const MAX_MENUS = 50;    
const ADD_INCREMENT = 1; 
const MEDICINES_PER_MENU = 10;

function Setting() {
    const { register, handleSubmit, setValue } = useForm();
    const { data: session, status: sessionStatus } = useSession();
    const { hospCode, isLoading: hospCodeLoading } = useHospCode();
    const router = useRouter();
    
    const [visibleMenus, setVisibleMenus] = useState(INITIAL_MENUS);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    // Hospital selection check
    useEffect(() => {
        if (hospCodeLoading) return;
        if (!hospCode) {
            router.push('/hospitals');
        }
    }, [hospCode, hospCodeLoading, router]);

    // Data fetching
    useEffect(() => {
        if (hospCode) {
            getPrescription();
        }
    }, [hospCode]);

    const getPrescription = async () => {
        if (!hospCode) return;

        setIsLoading(true);
        try {
            const res = await fetch(`/api/get-prescription/${hospCode}`);

            if (res.ok) {
                const data = await res.json();
                if (data.length > 0) {
                    const prescriptionData = data[0];
                    for (let key in prescriptionData) {
                        setValue(key, prescriptionData[key]);
                    }

                    const menuKeys = Object.keys(prescriptionData).filter(key => key.startsWith('Menu') && !key.includes('Obj'));
                    const highestMenuNumber = menuKeys.reduce((max, key) => {
                        const num = parseInt(key.replace('Menu', ''), 10);
                        return isNaN(num) ? max : Math.max(max, num);
                    }, 0);
                    
                    setVisibleMenus(Math.max(INITIAL_MENUS, highestMenuNumber));
                }
            } else {
                const errorData = await res.json();
                toast.error(errorData.msg || "Failed to fetch configuration.");
            }
        } catch (error) {
            console.error("Error fetching prescription:", error);
            toast.error("An error occurred while connecting to the server.");
        } finally {
            setIsLoading(false);
        }
    };

    const UpdatePrescription = async (data) => {
        if (!hospCode) {
            toast.error('Hospital code missing.');
            return;
        }

        setIsSaving(true);
        const loadingToast = toast.loading("Updating Settings...");
        
        try {
            const res = await fetch(`/api/prescriptionUpdate/${hospCode}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            const { message, error } = await res.json();

            toast.dismiss(loadingToast);
            if (error) {
                toast.error(error);
            } else {
                toast.success(message || "Prescription updated successfully!");
            }
        } catch (error) {
            toast.dismiss(loadingToast);
            toast.error("Failed to update. Please try again.");
        } finally {
            setIsSaving(false);
        }
    };

    const addMoreMenus = () => {
        setVisibleMenus(prev => Math.min(prev + ADD_INCREMENT, MAX_MENUS));
        toast.info("Added new menu section.", { autoClose: 1000 });
    };

    if (isLoading || hospCodeLoading || sessionStatus === 'loading') {
        return <Loader variant="fullpage" message="Loading Settings..." submessage="Preparing settings." />;
    }

    if (!hospCode) return null;

    const inputClasses = "w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:bg-white focus:border-emerald-400 transition-all placeholder-gray-400 font-medium";

    return (
        <div className="flex flex-col md:flex-row min-h-screen bg-white">
            <ToastContainer position="top-center" autoClose={3000} hideProgressBar theme="colored" />
            
            <AdminSidebar userRole={session?.user?.role} activePage="Update Prescription" />

            <main className="flex-1 min-w-0 font-sans">
                {/* ── Page Header (Register Style) ── */}
                <div className="bg-emerald-50/40 border-b border-emerald-100 pb-6 pt-8 md:pt-12 px-4 sticky top-0 z-20 backdrop-blur-md">
                    <div className="max-w-6xl mx-auto flex flex-col items-center md:flex-row md:items-center justify-between gap-4 text-center md:text-left">
                        <div>
                            <h1 className="text-2xl md:text-4xl font-extrabold text-gray-900 leading-tight tracking-tight mt-2 md:mt-0">
                                Prescription Management
                            </h1>
                        </div>
                        <button
                            onClick={handleSubmit(UpdatePrescription)}
                            disabled={isSaving}
                            className="w-full md:w-auto bg-emerald-600 hover:bg-emerald-500 text-white px-8 py-3.5 rounded-xl font-bold text-sm shadow-lg shadow-emerald-200 transition-all active:scale-95 flex items-center justify-center gap-2"
                        >
                            <Save size={18} />
                            <span>{isSaving ? "Saving Changes..." : "Save Settings"}</span>
                        </button>
                    </div>
                </div>

                <div className="max-w-6xl mx-auto px-4 pt-6 md:pt-10 flex flex-col lg:flex-row gap-8 lg:gap-12 pb-24">
                    
                    {/* ── Left Column: Hub Info (Register Profile Style) ── */}
                    <div className="w-full lg:w-80 shrink-0 space-y-6">
                        <div className="bg-gray-50/50 rounded-[2rem] p-6 border border-gray-100 text-center">
                            <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm">
                                <Settings size={40} />
                            </div>
                            
                            <div className="space-y-3 pt-2">
                                <div className="flex items-center justify-between text-xs font-bold px-2">
                                    <span className="text-gray-400 uppercase tracking-wider">Active Sections</span>
                                    <span className="text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">{visibleMenus}</span>
                                </div>
                                <div className="flex items-center justify-between text-xs font-bold px-2">
                                    <span className="text-gray-400 uppercase tracking-wider">Total Slots</span>
                                    <span className="text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">{visibleMenus * MEDICINES_PER_MENU}</span>
                                </div>
                            </div>
                        </div>

                        <div className="p-6 bg-emerald-50/40 rounded-[2rem] border border-emerald-100 space-y-4">
                            <h4 className="text-xs font-black text-emerald-700 uppercase tracking-widest flex items-center gap-2">
                                <ShieldCheck size={16} /> Quick Guide
                            </h4>
                            <ul className="space-y-3">
                                {[
                                    { icon: History, text: "Define quick-select topics" },
                                    { icon: Activity, text: "Add common medicines" },
                                    { icon: Stethoscope, text: "Appear in Doctor Portal" }
                                ].map((item, i) => (
                                    <li key={i} className="flex items-center gap-3 text-[11px] font-bold text-emerald-600">
                                        <item.icon size={14} className="shrink-0" />
                                        {item.text}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>

                    {/* ── Right Column: Form Area (Register Input Style) ── */}
                    <div className="flex-1 space-y-10">
                        <form onSubmit={handleSubmit(UpdatePrescription)} className="space-y-10">
                            {Array.from({ length: visibleMenus }).map((_, menuIndex) => (
                                <div key={menuIndex} className="bg-gray-50/30 rounded-[2.5rem] border border-gray-100 p-6 md:p-10 space-y-8">
                                    <div className="flex items-center justify-between border-b border-gray-100 pb-6">
                                        <div className="flex items-center gap-4">
                                            <div className="w-10 h-10 bg-white border border-gray-100 rounded-xl flex items-center justify-center font-black text-emerald-600 shadow-sm">
                                                {menuIndex + 1}
                                            </div>
                                            <div>
                                                <h3 className="font-black text-gray-900 text-lg">Menu Section</h3>
                                                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Configuration Area</p>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="space-y-6">
                                        <div className="space-y-2.5">
                                            <label className="block text-xs font-black text-gray-400 uppercase tracking-widest ml-1">
                                                Section Topic Name
                                            </label>
                                            <div className="relative">
                                                <ClipboardList className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                                                <input
                                                    className={`${inputClasses} pl-12`}
                                                    type="text"
                                                    placeholder="e.g., General Antibiotics"
                                                    {...register(`Menu${menuIndex + 1}`)}
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-2.5">
                                            <label className="block text-xs font-black text-gray-400 uppercase tracking-widest ml-1">
                                                Medicine Slots
                                            </label>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                {Array.from({ length: MEDICINES_PER_MENU }).map((_, objIndex) => (
                                                    <input
                                                        key={objIndex}
                                                        className={inputClasses}
                                                        type="text"
                                                        placeholder={`Medicine #${objIndex + 1}`}
                                                        {...register(`Menu${menuIndex + 1}Obj${objIndex + 1}`)}
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}

                            {/* ── Add More Button (Register Button Style) ── */}
                            {visibleMenus < MAX_MENUS && (
                                <button
                                    type="button"
                                    onClick={addMoreMenus}
                                    className="w-full py-10 rounded-[2.5rem] border-2 border-dashed border-emerald-100 text-emerald-600 hover:bg-emerald-50 hover:border-emerald-300 transition-all duration-300 flex flex-col items-center justify-center gap-3 group"
                                >
                                    <div className="w-12 h-12 bg-white rounded-full shadow-sm flex items-center justify-center group-hover:scale-110 transition-transform">
                                        <Plus size={24} />
                                    </div>
                                    <span className="font-black uppercase tracking-widest text-xs">Add 10 More Medicine Slots</span>
                                </button>
                            )}

                            {/* ── Save Button (Mobile/Sticky Bottom) ── */}
                            <div className="pt-10">
                                <button 
                                    className="w-full h-16 rounded-[1.5rem] shadow-xl shadow-emerald-600/20 bg-emerald-600 text-white font-black text-lg hover:bg-emerald-500 transition-all active:scale-[0.98] flex items-center justify-center gap-3" 
                                    type='submit' 
                                    disabled={isSaving}
                                >
                                    {isSaving ? (
                                        <div className="w-6 h-6 border-4 border-white/30 border-t-white rounded-full animate-spin" />
                                    ) : (
                                        <>
                                            <Save size={24} />
                                            <span>Update Settings</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </main>
        </div>
    );
}

export default Setting;
