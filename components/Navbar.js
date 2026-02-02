'use client';

import { React, useMemo, useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSession, signIn, signOut } from "next-auth/react";
import { useHospCode } from '@/app/lib/hooks/useHospCode';

function Navbar() {
    const { data: session } = useSession();
    const { hospCode } = useHospCode();  // ✅ Fixed: hospCode (not hospcode)
    const [menuOpen, setMenuOpen] = useState(false);

    const [hospitalInfo, setHospitalInfo] = useState({
        logoUrl: null,
        name: null,
        loading: true,
    });

    // Move all config objects inside the component with useMemo
    const configs = useMemo(() => {
        const guestConfig = {
            links: [
                { href: '/', label: 'Home' },
                { href: '/Services', label: 'Hospital Services' },
                { href: '/Register', label: 'Book Appointment' },
                { href: '/all-doctors', label: 'Doctors' },
                { href: '/hospitals', label: 'Set-Hospital' }
            ],
            theme: {
                primary: 'bg-[#019863]', hover: 'hover:bg-[#016844]', text: 'text-[#019863]',
                hoverText: 'hover:text-[#016844]', ring: 'ring-[#019863]', border: 'border-[#019863]',
            }
        };

        const patientConfig = {
            links: [
                { href: '/', label: 'Home' },
                { href: '/Dashboard', label: 'Patient Profile' },
                { href: '/Services', label: 'Hospital Services' },
                { href: '/Register', label: 'Book Appointment' },
                { href: '/all-doctors', label: 'Doctors' },
                { href: '/hospitals', label: 'Set-Hospital' }
            ],
            theme: guestConfig.theme
        };

        const doctorConfig = {
            links: [
                { href: '/owner', label: 'D.r Chamber' },
                { href: '/Services', label: 'Hospital Services' },
                { href: '/hospitals', label: 'Set-Hospital' }
            ],
            theme: {
                primary: 'bg-blue-600', hover: 'hover:bg-blue-800', text: 'text-blue-600',
                hoverText: 'hover:text-blue-800', ring: 'ring-blue-600', border: 'border-blue-600',
            },
            roleLabel: "Doctor Portal"
        };

        const technicianConfig = {
            links: [
                { href: '/Services', label: 'Hospital Services' },
                { href: `/technician/${hospCode}`, label: 'Technician Dashboard' },
                { href: '/hospitals', label: 'Set-Hospital' }
            ],
            theme: {
                primary: 'bg-red-600', hover: 'hover:bg-red-800', text: 'text-red-600',
                hoverText: 'hover:text-red-800', ring: 'ring-red-600', border: 'border-red-600',
            },
            roleLabel: "Technician Portal"
        };

        const receptionistConfig = {
            links: [
                { href: '/Services', label: 'Hospital Services' },
                { href: `/receptionist/${hospCode}`, label: 'Receptionist Dashboard' },
                { href: '/hospitals', label: 'Set-Hospital' }
            ],
            theme: {
                primary: 'bg-pink-500', hover: 'hover:bg-pink-500', text: 'text-pink-500',
                hoverText: 'hover:text-pink-500', ring: 'ring-pink-500', border: 'border-pink-500',
            },
            roleLabel: "Receptionist Portal"
        };

        const adminConfig = {
            links: [
                { href: '/qr-codes', label: 'QR codes' },
                { href: '/Services', label: 'Services' },
                { href: '/owner', label: 'D.r Chamber' },
                { href: 'https://www.register.time-matters.app/editHospital', label: 'Manage Hospital' },
                { href: '/hospitals', label: 'Set-Hospital' }
            ],
            theme: {
                primary: 'bg-indigo-600', hover: 'hover:bg-indigo-800', text: 'text-indigo-600',
                hoverText: 'hover:text-indigo-800', ring: 'ring-indigo-600', border: 'border-indigo-600',
            },
            roleLabel: "Admin Panel"
        };

        return { guestConfig, patientConfig, doctorConfig, technicianConfig, receptionistConfig, adminConfig };
    }, [hospCode]);

    // ✅ Updated: Fetch hospital info when hospCode changes
    useEffect(() => {
        const fetchHospitalInfo = async () => {
            try {
                // Set loading state
                setHospitalInfo(prev => ({ ...prev, loading: true }));

                // If no hospCode, use defaults
                if (!hospCode) {
                    console.log("HospCode is not defined, using defaults.");
                    setHospitalInfo({
                        logoUrl: '/LOGO Original.png',
                        name: 'HealthCareHub',
                        loading: false
                    });
                    return;
                }

                // Fetch hospital data using hospCode
                const res = await fetch(`/api/get-logo-name/${hospCode}`);

                if (!res.ok) {
                    throw new Error('Failed to fetch hospital data');
                }

                const data = await res.json();

                setHospitalInfo({
                    logoUrl: data.logo?.url || '/LOGO Original.png',
                    name: data.Hospitalname || 'HealthCareHub',
                    loading: false,
                });

            } catch (error) {
                console.error("Error fetching hospital info:", error);
                setHospitalInfo({
                    logoUrl: '/LOGO Original.png',
                    name: 'HealthCareHub',
                    loading: false,
                });
            }
        };

        fetchHospitalInfo();
    }, [hospCode]);

    const { links: navLinks, theme, roleLabel } = useMemo(() => {
        const role = session?.user?.role;
        if (role === 'admin') return configs.adminConfig;
        if (role === 'doctor') return configs.doctorConfig;
        if (role === 'technician') return configs.technicianConfig;
        if (role === 'receptionist') return configs.receptionistConfig;
        if (session) return configs.patientConfig;
        return configs.guestConfig;
    }, [session, configs]);

    // Minimal navbar for when no hospital is selected (matches hospitals page design)
    if (!hospCode) {
        return (
            <header className="bg-white border-b border-gray-100">
                <div className="max-w-6xl mx-auto px-4 py-4">
                    <div className="flex items-center justify-between">
                        {/* Logo */}
                        <Link href="/" className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-green-600 rounded-lg flex items-center justify-center">
                                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                                </svg>
                            </div>
                            <span className="text-xl font-bold text-gray-900">Time Matters</span>
                        </Link>

                        {/* Desktop Nav */}
                        <nav className="hidden md:flex items-center gap-6">
                            <Link href="/" className="text-sm font-medium text-gray-600 hover:text-green-600 transition-colors">
                                Home
                            </Link>
                            <Link href="/hospitals" className="text-sm font-medium text-green-600 hover:text-green-700 transition-colors">
                                Find Hospital
                            </Link>
                            <Link
                                href="https://www.register.time-matters.app"
                                className="text-sm font-medium text-gray-600 hover:text-green-600 transition-colors"
                            >
                                Register Hospital
                            </Link>
                        </nav>

                        {/* Auth Button */}
                        <div className="flex items-center gap-3">
                            {!session ? (
                                <button
                                    onClick={() => signIn("google")}
                                    className="hidden md:flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-5 py-2 rounded-lg font-medium text-sm transition-colors"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
                                    </svg>
                                    Sign In
                                </button>
                            ) : (
                                <div className="hidden md:flex items-center gap-3">
                                    <button
                                        onClick={() => signOut("google")}
                                        className="text-sm font-medium text-gray-600 hover:text-green-600 transition-colors"
                                    >
                                        Sign Out
                                    </button>
                                    {session.user.image && (
                                        <div className="w-9 h-9 rounded-full overflow-hidden ring-2 ring-green-500 ring-offset-1">
                                            <Image
                                                src={session.user.image}
                                                alt={session.user.name || 'User'}
                                                width={36}
                                                height={36}
                                                className="w-full h-full object-cover"
                                            />
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Mobile Menu Toggle */}
                            <button
                                className="md:hidden p-2 text-gray-600 hover:text-green-600 rounded-lg hover:bg-gray-50 transition-colors"
                                onClick={() => setMenuOpen(!menuOpen)}
                            >
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={menuOpen ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"} />
                                </svg>
                            </button>
                        </div>
                    </div>

                    {/* Mobile Menu */}
                    {menuOpen && (
                        <div className="md:hidden mt-4 pt-4 border-t border-gray-100">
                            <nav className="flex flex-col gap-3">
                                <Link
                                    href="/"
                                    className="text-sm font-medium text-gray-600 hover:text-green-600 py-2"
                                    onClick={() => setMenuOpen(false)}
                                >
                                    Home
                                </Link>
                                <Link
                                    href="/hospitals"
                                    className="text-sm font-medium text-green-600 py-2"
                                    onClick={() => setMenuOpen(false)}
                                >
                                    Find Hospital
                                </Link>
                                <Link
                                    href="https://www.register.time-matters.app"
                                    className="text-sm font-medium text-gray-600 hover:text-green-600 py-2"
                                    onClick={() => setMenuOpen(false)}
                                >
                                    Register Hospital
                                </Link>
                                <div className="pt-3 border-t border-gray-100">
                                    {!session ? (
                                        <button
                                            onClick={() => { signIn("google"); setMenuOpen(false); }}
                                            className="w-full bg-green-600 hover:bg-green-700 text-white py-2.5 rounded-lg font-medium text-sm transition-colors"
                                        >
                                            Sign In
                                        </button>
                                    ) : (
                                        <button
                                            onClick={() => { signOut("google"); setMenuOpen(false); }}
                                            className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 py-2.5 rounded-lg font-medium text-sm transition-colors"
                                        >
                                            Sign Out
                                        </button>
                                    )}
                                </div>
                            </nav>
                        </div>
                    )}
                </div>
            </header>
        );
    }

    // Full navbar when hospital is selected
    return (
        <>
            <header className={`sticky top-0 z-50 w-full bg-white/80 backdrop-blur-md shadow-sm border-b-2 ${theme.border}`}>
                <div className="flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">

                    {/* Left Section: Logo and Brand */}
                    <div className="flex items-center gap-4">
                        <Link href="/" className="flex-shrink-0">
                            {hospitalInfo.loading ? (
                                <div className="h-10 w-24 sm:h-12 sm:w-32 rounded-full bg-gray-200 animate-pulse"></div>
                            ) : (
                                <Image
                                    className="h-10 w-24 sm:h-12 sm:w-32 rounded-full object-contain transition-transform hover:scale-105"
                                    src={hospitalInfo.logoUrl}
                                    width={128}
                                    height={48}
                                    alt="Hospital Logo"
                                    priority
                                />
                            )}
                        </Link>
                        {hospitalInfo.loading ? (
                            <div className="hidden sm:block h-6 w-40 rounded-md bg-gray-200 animate-pulse"></div>
                        ) : (
                            <h2 className="hidden sm:block text-lg font-bold bg-gradient-to-r from-[#019863] to-[#1C160C] bg-clip-text text-transparent">
                                {hospitalInfo.name}
                            </h2>
                        )}
                    </div>

                    {/* Center Section: Desktop Navigation Links */}
                    <nav className="hidden md:flex items-center gap-8">
                        {roleLabel && (
                            <div className="flex items-center gap-2 border-r pr-8">
                                <span className={`text-sm font-bold ${theme.text} animate-pulse`}>{roleLabel}</span>
                            </div>
                        )}
                        {navLinks.map((link) => (
                            <Link
                                key={link.href}
                                className={`text-sm font-medium ${theme.hoverText} transition-colors`}
                                href={link.href}
                            >
                                {link.label}
                            </Link>
                        ))}
                    </nav>

                    {/* Right Section: Auth buttons and User Avatar */}
                    <div className="hidden md:flex items-center gap-4">
                        {!session ? (
                            <button
                                className={`flex items-center justify-center h-10 px-6 ${theme.primary} text-white font-bold rounded-full ${theme.hover} transition-colors shadow-md hover:shadow-lg`}
                                onClick={() => signIn("google")}
                            >
                                Login
                            </button>
                        ) : (
                            <div className="flex items-center gap-4">
                                <button
                                    className={`flex items-center justify-center h-10 px-6 ${theme.primary} text-white font-bold rounded-full ${theme.hover} transition-colors shadow-md hover:shadow-lg`}
                                    onClick={() => signOut("google")}
                                >
                                    LogOut
                                </button>
                                {session.user.image && (
                                    <div className={`w-10 h-10 rounded-full overflow-hidden ring-2 ${theme.ring} ring-offset-2 transition-transform hover:scale-110`}>
                                        <Image
                                            src={session.user.image}
                                            alt={session.user.name || 'User Avatar'}
                                            width={100}
                                            height={100}
                                            className="w-full h-full object-cover"
                                        />
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Mobile: Hamburger menu button */}
                    <div className="md:hidden">
                        <button
                            className={`${theme.text} ${theme.hoverText} transition-colors p-2 rounded-lg hover:bg-gray-100`}
                            onClick={() => setMenuOpen(!menuOpen)}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6">
                                <path strokeLinecap="round" strokeLinejoin="round" d={menuOpen ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"} />
                            </svg>
                        </button>
                    </div>

                </div>
            </header>

            {/* Mobile menu (Fly-out) */}
            <div className={`fixed inset-x-0 top-16 bottom-0 bg-black/50 z-40 transition-opacity duration-300 md:hidden ${menuOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} onClick={() => setMenuOpen(false)}>
                <div
                    className={`absolute right-0 top-0 h-full w-64 bg-white shadow-lg transform transition-transform duration-300 ${menuOpen ? 'translate-x-0' : 'translate-x-full'}`}
                    onClick={e => e.stopPropagation()}
                >
                    <div className="flex flex-col p-6 gap-6">
                        {roleLabel && (
                            <span className={`text-sm font-bold ${theme.text} text-center pb-4 border-b`}>{roleLabel}</span>
                        )}
                        {navLinks.map((link) => (
                            <Link
                                key={link.href}
                                className={`text-base font-medium ${theme.hoverText} transition-colors`}
                                href={link.href}
                                onClick={() => setMenuOpen(false)}
                            >
                                {link.label}
                            </Link>
                        ))}

                        <div className='border-t pt-6 mt-auto'>
                            {!session ? (
                                <button
                                    className={`w-full flex items-center justify-center h-10 px-6 ${theme.primary} text-white font-bold rounded-full ${theme.hover} transition-colors shadow-md`}
                                    onClick={() => { signIn("google"); setMenuOpen(false); }}
                                >
                                    Login
                                </button>
                            ) : (
                                <button
                                    className={`w-full flex items-center justify-center h-10 px-6 ${theme.primary} text-white font-bold rounded-full ${theme.hover} transition-colors shadow-md`}
                                    onClick={() => { signOut("google"); setMenuOpen(false); }}
                                >
                                    LogOut
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}

export default Navbar;

