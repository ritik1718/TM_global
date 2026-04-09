'use client';
import React from 'react';
import { User, ClipboardList, UserPlus, Stethoscope, Edit , Users } from "lucide-react";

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
        <div className="w-full md:w-64 bg-gray-100 p-4 md:min-h-screen">
            <h2 className="text-xl font-bold mb-6 text-center md:text-left">MediCare</h2>
            
            <ul className="flex flex-row md:flex-col justify-around md:justify-start overflow-x-auto md:space-y-2">
                {navItems.map((item) => {
                    // --- Visibility Logic ---
                    // 1. A link is considered public if its `roles` array is not defined.
                    // 2. If it has a `roles` array, the user's role MUST be included in it.
                    const canView = !item.roles || item.roles.includes(userRole);

                    // If the user does not have permission, don't render the link at all.
                    if (!canView) {
                        return null;
                    }

                    const Icon = item.icon;
                    const isActive = activePage === item.label;

                    // Dynamically build the class string for the link.
                    const linkClasses = `
                        flex items-center md:space-x-3 text-gray-700 hover:bg-gray-200 
                        p-3 rounded-lg transition-colors cursor-pointer 
                        ${isActive ? 'bg-gray-200 font-semibold' : ''}
                    `;

                    return (
                        <li key={item.label}>
                            <a href={item.href}>
                                <div className={linkClasses.trim()}>
                                    <Icon size={20} />
                                    <span className="hidden md:inline">{item.label}</span>
                                </div>
                            </a>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
};

export default Sidebar;

