'use client';
import React, { useEffect, useState } from 'react';
import { useForm } from "react-hook-form";
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import { useRouter } from 'next/navigation';

// Constants for managing the form size
const INITIAL_MENUS = 5; // Start with 5 menus (50 medicines)
const MAX_MENUS = 50;    // Maximum of 50 menus (500 medicines)
const ADD_INCREMENT = 1; // Add 1 menu at a time (10 medicines)
const MEDICINES_PER_MENU = 10;

function Setting() {
    const { register, handleSubmit, setValue } = useForm();
    const { hospCode, isLoading: hospCodeLoading } = useHospCode();
    const router = useRouter();
    const [visibleMenus, setVisibleMenus] = useState(INITIAL_MENUS);
    const [isLoading, setIsLoading] = useState(true);

    // Hospital selection check
    useEffect(() => {
        if (hospCodeLoading) return;
        if (!hospCode) {
            router.push('/hospitals');
        }
    }, [hospCode, hospCodeLoading, router]);

    // This hook now only handles the initial data fetching.
    useEffect(() => {
        if (hospCode) {
            getPrescription();
        }
    }, [hospCode]); // Runs when hospCode is available

    const getPrescription = async () => {
        if (!hospCode) return;

        setIsLoading(true);
        try {
            const res = await fetch(`/api/get-prescription/${hospCode}`);

            if (res.ok) {
                const data = await res.json();
                if (data.length > 0) {
                    const prescriptionData = data[0];
                    // Pre-fill the form with all existing data fields.
                    for (let key in prescriptionData) {
                        setValue(key, prescriptionData[key]);
                    }

                    // **FIX:** Check the fetched data to determine how many menus to show.
                    const menuKeys = Object.keys(prescriptionData).filter(key => key.startsWith('Menu') && !key.includes('Obj'));
                    const highestMenuNumber = menuKeys.reduce((max, key) => {
                        const num = parseInt(key.replace('Menu', ''), 10);
                        return isNaN(num) ? max : Math.max(max, num);
                    }, 0);
                    
                    // Set the visible menus to the highest number found, or the initial value.
                    setVisibleMenus(Math.max(INITIAL_MENUS, highestMenuNumber));

                } else {
                    console.log("No prescription data found. Please set the Prescription.");
                }
            } else {
                const errorData = await res.json();
                alert(errorData.msg || "An error occurred while fetching the data.");
            }
        } catch (error) {
            console.error("Error fetching prescription:", error);
            alert("An error occurred while fetching the data.");
        } finally {
            setIsLoading(false);
        }
    };

    const UpdatePrescription = async (data) => {
        if (!hospCode) {
            alert('Please select a hospital first');
            return;
        }

        try {
            const res = await fetch(`/api/prescriptionUpdate/${hospCode}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            const { message, error } = await res.json();

            if (error) {
                alert(error);
            } else {
                alert(message);
            }
        } catch (error) {
            console.error("Error updating prescription:", error);
        }
    };

    const addMoreMenus = () => {
        setVisibleMenus(prev => Math.min(prev + ADD_INCREMENT, MAX_MENUS));
    };

    // --- Conditional Rendering ---

    if (isLoading || hospCodeLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-violet-600 mx-auto mb-4"></div>
                    <p>Loading Prescription Data...</p>
                </div>
            </div>
        );
    }

    if (!hospCode) {
        return null; // Will redirect via useEffect
    }

    return (
        <div className="min-h-screen bg-white p-4 md:p-6 lg:p-8">
            <form onSubmit={handleSubmit(UpdatePrescription)} className="max-w-[1400px] mx-auto">
                {/* Header with Hospital Code */}
                <div className="mb-6">
                    <h1 className="text-2xl font-bold text-gray-900 mb-2">Prescription Management</h1>
                    <p className="text-sm text-gray-600">Hospital Code: <span className="font-mono font-semibold text-violet-600">{hospCode}</span></p>
                </div>

                {/* Main content grid, now dynamically sized */}
                <div className="flex flex-col md:flex-row md:flex-wrap gap-6">
                    {Array.from({ length: visibleMenus }).map((_, menuIndex) => (
                        <div
                            id={`menu${menuIndex + 1}`}
                            key={menuIndex}
                            className="w-full md:w-[calc(50%-12px)] lg:w-[calc(33.333%-16px)] bg-white rounded-xl shadow-sm p-4 border"
                        >
                            <div className="space-y-4">
                                {/* Topic Input */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Topic for Menu {menuIndex + 1}
                                    </label>
                                    <input
                                        className="w-full px-4 py-2 rounded-lg bg-[#F4EFE6] border border-violet-500 focus:ring-2 focus:ring-violet-500 focus:border-transparent"
                                        type="text"
                                        placeholder={`Topic for Menu ${menuIndex + 1}`}
                                        {...register(`Menu${menuIndex + 1}`)}
                                    />
                                </div>

                                {/* Prescription Inputs */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {Array.from({ length: MEDICINES_PER_MENU }).map((_, objIndex) => (
                                        <div key={objIndex}>
                                            <input
                                                className="w-full px-4 py-2 rounded-lg bg-[#F4EFE6] border border-violet-500 focus:ring-2 focus:ring-violet-500 focus:border-transparent"
                                                type="text"
                                                placeholder={`Medicine ${objIndex + 1}`}
                                                {...register(`Menu${menuIndex + 1}Obj${objIndex + 1}`)}
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                {/* "Add More" Button */}
                {visibleMenus < MAX_MENUS && (
                    <div className="mt-6">
                        <button
                            type="button"
                            onClick={addMoreMenus}
                            className="w-full md:w-auto px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-sm transition-colors"
                        >
                            + Add 10 More Medicines
                        </button>
                    </div>
                )}

                {/* Submit Button */}
                <div className="mt-6 sticky bottom-4 md:relative md:bottom-0">
                    <button
                        type="submit"
                        className="w-full md:w-auto px-6 py-3 bg-violet-900 hover:bg-violet-800 text-white font-semibold rounded-lg shadow-sm transition-colors"
                    >
                        Update Prescription
                    </button>
                </div>
            </form>
        </div>
    );
}

export default Setting;
