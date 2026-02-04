// Dynamic Hospital Selection Page for Dashboard
// URL: /hospitals/patientprofile-redirect/[HospCode]
// Automatically selects hospital and redirects to /Dashboard (requires login)

'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession, signIn } from 'next-auth/react';

export default function DashboardRedirectPage() {
    const params = useParams();
    const router = useRouter();
    const { data: session, status: sessionStatus, update } = useSession();

    const [status, setStatus] = useState('loading'); // 'loading', 'success', 'login_required', 'error'
    const [hospitalName, setHospitalName] = useState('');
    const [errorMessage, setErrorMessage] = useState('');
    const [hospitalData, setHospitalData] = useState(null);

    useEffect(() => {
        const hospCode = params?.HospCode;

        if (!hospCode) {
            setStatus('error');
            setErrorMessage('No hospital code provided');
            return;
        }

        // Clear existing hospital data from localStorage
        localStorage.removeItem('selectedHospCode');
        localStorage.removeItem('selectedHospitalName');

        findHospital(hospCode);
    }, [params]);

    // IMPROVED: Handle redirect after login OR when session becomes authenticated
    useEffect(() => {
        if (sessionStatus === 'authenticated' && hospitalData) {
            // User is authenticated and hospital data is ready
            if (status === 'login_required' || status === 'loading') {
                proceedWithRedirect(hospitalData);
            }
        }
    }, [sessionStatus, hospitalData, status]);

    const findHospital = async (hospCode) => {
        try {
            setStatus('loading');

            // Get hospital by exact HospCode using dedicated API
            const response = await fetch(`/api/hospitals/${encodeURIComponent(hospCode)}`);
            const result = await response.json();

            if (!result.success || !result.data) {
                setStatus('error');
                setErrorMessage('Hospital not found. Please check the code and try again.');
                return;
            }

            const hospital = result.data;
            setHospitalName(hospital.Hospitalname);
            setHospitalData(hospital);

            // Store NEW hospital data in localStorage
            localStorage.setItem('selectedHospCode', hospital.HospCode);
            localStorage.setItem('selectedHospitalName', hospital.Hospitalname);

            // IMPROVED: Check login status
            if (sessionStatus === 'loading') {
                // Wait for session to load
                return;
            }

            if (sessionStatus === 'unauthenticated') {
                // Not logged in - show login screen
                setStatus('login_required');
                return;
            }

            if (sessionStatus === 'authenticated') {
                // Already logged in - proceed immediately
                proceedWithRedirect(hospital);
            }

        } catch (error) {
            console.error('Error finding hospital:', error);
            setStatus('error');
            setErrorMessage('Something went wrong. Please try again.');
        }
    };

    const proceedWithRedirect = async (hospital) => {
        try {
            // Prevent multiple calls
            if (status === 'success') return;

            setStatus('success');

            // Update session with NEW hospital code (replacing old one)
            if (session?.user) {
                try {
                    const setHospResponse = await fetch('/api/auth/set-hospital', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ hospCode: hospital.HospCode }),
                    });

                    if (setHospResponse.ok) {
                        // Force session update with new hospCode
                        await update({ hospCode: hospital.HospCode });
                    }
                } catch (err) {
                    console.log('Session update skipped:', err);
                }
            }

            // Redirect to Dashboard page after brief delay
            setTimeout(() => {
                router.push('/Dashboard');
            }, 1500);
        } catch (error) {
            console.error('Error during redirect:', error);
            setStatus('error');
            setErrorMessage('Something went wrong. Please try again.');
        }
    };

    const handleLogin = () => {
        // Store current URL for redirect after login
        const returnUrl = window.location.pathname;
        signIn('google', { callbackUrl: returnUrl });
    };

    return (
        <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#FAFDF7' }}>
            <div className="max-w-md w-full mx-4">
                <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8 text-center">

                    {/* Loading State */}
                    {status === 'loading' && (
                        <>
                            <div className="w-16 h-16 mx-auto mb-6 relative">
                                <div className="absolute inset-0 rounded-full border-4 border-blue-100"></div>
                                <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-blue-600 animate-spin"></div>
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                    </svg>
                                </div>
                            </div>
                            <h1 className="text-xl font-semibold text-gray-900 mb-2">
                                Finding Hospital
                            </h1>
                            <p className="text-gray-500 mb-4">
                                Looking up <span className="font-mono bg-gray-100 px-2 py-0.5 rounded text-blue-700">{params?.HospCode}</span>
                            </p>
                            <div className="flex items-center justify-center gap-1.5">
                                <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                                <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                                <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                            </div>
                        </>
                    )}

                    {/* Login Required State */}
                    {status === 'login_required' && (
                        <>
                            <div className="w-16 h-16 mx-auto mb-6 bg-amber-100 rounded-full flex items-center justify-center">
                                <svg className="w-8 h-8 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                </svg>
                            </div>
                            <h1 className="text-xl font-semibold text-gray-900 mb-2">
                                Login Required
                            </h1>
                            <p className="text-gray-600 mb-2">
                                {hospitalName}
                            </p>
                            <p className="text-gray-500 text-sm mb-6">
                                Please sign in to access your patient dashboard
                            </p>
                            <div className="space-y-3">
                                <button
                                    onClick={handleLogin}
                                    className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-medium transition-colors"
                                >
                                    <svg className="w-5 h-5" viewBox="0 0 24 24">
                                        <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                                        <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                                        <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                                        <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                                    </svg>
                                    Sign in with Google
                                </button>
                                <button
                                    onClick={() => router.push('/hospitals')}
                                    className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 py-3 rounded-lg font-medium transition-colors"
                                >
                                    Browse Hospitals
                                </button>
                            </div>
                        </>
                    )}

                    {/* Success State */}
                    {status === 'success' && (
                        <>
                            <div className="w-16 h-16 mx-auto mb-6 bg-blue-100 rounded-full flex items-center justify-center">
                                <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                            </div>
                            <h1 className="text-xl font-semibold text-gray-900 mb-2">
                                Welcome Back!
                            </h1>
                            <p className="text-gray-600 mb-4">
                                {hospitalName}
                            </p>
                            <div className="bg-blue-50 border border-blue-100 rounded-lg px-4 py-3 mb-4">
                                <p className="text-sm text-blue-700">
                                    Redirecting to your dashboard...
                                </p>
                            </div>
                            <div className="flex items-center justify-center gap-1.5">
                                <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                                <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" style={{ animationDelay: '200ms' }}></div>
                                <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" style={{ animationDelay: '400ms' }}></div>
                            </div>
                        </>
                    )}

                    {/* Error State */}
                    {status === 'error' && (
                        <>
                            <div className="w-16 h-16 mx-auto mb-6 bg-red-100 rounded-full flex items-center justify-center">
                                <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                </svg>
                            </div>
                            <h1 className="text-xl font-semibold text-gray-900 mb-2">
                                Hospital Not Found
                            </h1>
                            <p className="text-gray-500 mb-6">
                                {errorMessage}
                            </p>
                            <div className="space-y-3">
                                <button
                                    onClick={() => router.push('/hospitals')}
                                    className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-medium transition-colors"
                                >
                                    Browse All Hospitals
                                </button>
                                <button
                                    onClick={() => router.push('/')}
                                    className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 py-3 rounded-lg font-medium transition-colors"
                                >
                                    Go to Homepage
                                </button>
                            </div>
                        </>
                    )}
                </div>

                {/* Footer Text */}
                <p className="text-center text-sm text-gray-400 mt-6">
                    Powered by Time Matters Healthcare
                </p>
            </div>
        </div>
    );
}
