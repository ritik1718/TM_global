'use client';
import React from 'react';
import { User, ClipboardList, UserPlus, Stethoscope, Edit , Users, Activity } from "lucide-react";
import Link from 'next/link';

// The navigation links are defined in an array for easy management.
// The `roles` property is an array listing which user roles can see the link.
// If a link should be visible to everyone (e.g., 'Patients'), omit the `roles` property.
const navItems = [
    { href: "/owner", icon: User, label: "Patients" },
    { href: "/appointments", icon: ClipboardList, label: "Appointments" },
    { href: "/add-dr", icon: UserPlus, label: "Add Doctor", roles: ['admin'] },
    { href: "/manage-doctors", icon: Stethoscope, label: "Manage Doctors", roles: ['admin'] },
    { href: "/manage-staff", icon: Users, label: "Manage Staff", roles: ['admin'] },
    { href: "/collabrator", icon: Users, label: "Collaborators", roles: ['admin', 'doctor'] },
    { href: "/setting", icon: Edit, label: "Update Prescription" },
];

/**
 * A reusable sidebar component with role-based visibility for navigation links.
 * @param {object} props - The component props.
 * @param {string} props.userRole - The role of the current user (e.g., 'admin', 'doctor'). This is required for the visibility logic to work.
 * @param {string} props.activePage - The label of the currently active page (e.g., "Patients") to apply active styling.
 */
const Sidebar = ({ userRole, activePage }) => {
    return (
        <div className="w-full md:w-72 bg-white border-b md:border-b-0 md:border-r border-gray-100 md:min-h-screen shrink-0 flex flex-col shadow-[2px_0_8px_-4px_rgba(0,0,0,0.05)] z-20 md:sticky md:top-0 md:h-screen">
            
            {/* Desktop Brand Header */}
            <div className="hidden md:flex items-center gap-3 px-6 py-8 border-b border-gray-50/50">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 flex items-center justify-center shadow-md">
                    <Activity className="text-white w-6 h-6" />
                </div>
                <div>
                    <h2 className="text-xl font-extrabold text-gray-900 tracking-tight leading-none mb-1">Time Matters</h2>
                    <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest">Admin Hub</p>
                </div>
            </div>
            
            {/* Navigation List Area */}
            <div className="p-3 md:p-4 md:flex-1 overflow-hidden md:overflow-y-auto scrollbar-none flex flex-col">
                {/* Mobile Brand */}
                <div className="md:hidden flex items-center justify-between px-2 mb-3 mt-1">
                    <h2 className="text-lg font-extrabold text-gray-900 tracking-tight flex items-center gap-2">
                         <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center">
                            <Activity className="w-4 h-4" />
                         </div>
                         Time Matters
                    </h2>
                    {userRole && (
                        <div className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full uppercase tracking-wider">
                            {userRole}
                        </div>
                    )}
                </div>

                <ul className="flex flex-row md:flex-col gap-2 md:gap-3 overflow-x-auto pb-2 md:pb-0 hide-scroll w-full pl-1 pr-4 md:pl-0 md:pr-0">
                    {navItems.map((item) => {
                        // --- Visibility Logic ---
                        // 1. A link is considered public if its `roles` array is not defined.
                        // 2. If it has a `roles` array, the user's role MUST be included in it.
                        const canView = !item.roles || item.roles.includes(userRole);

                        // If the user does not have permission, don't render the link at all.
                        if (!canView) return null;

                        const Icon = item.icon;
                        const isActive = activePage === item.label;

                        // Desktop vs Mobile active states handling
                        const activeClasses = isActive 
                            ? 'bg-emerald-50 text-emerald-800 font-bold ring-1 ring-emerald-200/50 shadow-sm' 
                            : 'text-gray-500 hover:bg-gray-50 hover:text-emerald-600';

                        const linkClasses = `
                            flex flex-col md:flex-row items-center gap-2 md:gap-3.5 
                            p-2.5 md:p-3.5 rounded-xl transition-all duration-200 cursor-pointer 
                            min-w-[5.5rem] md:min-w-0 flex-shrink-0 group
                            ${activeClasses}
                        `;
                        
                        return (
                            <li key={item.label}>
                                <Link href={item.href} className="block w-full">
                                    <div className={linkClasses.trim()}>
                                        <div className={`p-1.5 md:p-0 rounded-lg md:rounded-none transition-colors ${isActive ? 'bg-white shadow-sm ring-1 ring-gray-100 md:shadow-none md:ring-0 md:bg-transparent text-emerald-600' : 'bg-transparent text-gray-400 group-hover:text-emerald-500'}`}>
                                            <Icon size={20} strokeWidth={isActive ? 2.5 : 2} className="w-5 h-5 md:w-5 md:h-5 mx-auto md:mx-0" />
                                        </div>
                                        <span className={`text-[10px] md:text-[13px] whitespace-nowrap text-center md:text-left ${isActive ? 'font-bold' : 'font-semibold'}`}>
                                            {item.label}
                                        </span>
                                    </div>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </div>
            
            {/* User Bottom Area (Desktop) */}
            <div className="hidden md:block p-4 border-t border-gray-100 mt-auto bg-gray-50/50">
                 <div className="bg-white rounded-2xl p-4 flex items-center gap-3 border border-gray-200 hover:border-emerald-200 transition-colors shadow-sm cursor-pointer group">
                     <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold text-sm shrink-0 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                         {userRole ? userRole.charAt(0).toUpperCase() : 'U'}
                     </div>
                     <div className="min-w-0">
                         <p className="text-xs font-bold text-gray-900 truncate capitalize">{userRole || 'Unknown'} Account</p>
                         <p className="text-[10px] text-gray-500 uppercase tracking-widest mt-0.5">Active Session</p>
                     </div>
                 </div>
            </div>

            {/* Custom style for hiding scrollbar visually but keeping functionality on mobile */}
            <style dangerouslySetInnerHTML={{__html: `
                .hide-scroll::-webkit-scrollbar {
                    display: none;
                }
                .hide-scroll {
                    -ms-overflow-style: none;
                    scrollbar-width: none;
                }
            `}} />
        </div>
    );
};

export default Sidebar;
