// Dynamic Hospital Selection Page
// URL: /hospitals/[HospCode]
// Automatically selects hospital and redirects to /Register

'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';

export default function HospitalRedirectPage() {
    const params = useParams();
    const router = useRouter();
    const { data: session, status: sessionStatus, update } = useSession();

    const [status, setStatus] = useState('loading'); // 'loading', 'success', 'error'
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

        findAndSelectHospital(hospCode);
    }, [params]);

    // Handle session changes for logged-in users
    useEffect(() => {
        if (sessionStatus === 'authenticated' && hospitalData && status === 'loading') {
            proceedWithRedirect(hospitalData);
        }
    }, [sessionStatus, hospitalData]);

    const findAndSelectHospital = async (hospCode) => {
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

            // Check session status
            if (sessionStatus === 'loading') {
                // Wait for session to load
                return;
            }

            if (sessionStatus === 'authenticated') {
                // Already logged in - update session and proceed
                proceedWithRedirect(hospital);
                return;
            }

            // Not logged in or session loading - proceed to registration
            proceedWithRedirect(hospital);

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

            // Update session with NEW hospital code (if logged in)
            if (sessionStatus === 'authenticated' && session?.user) {
                try {
                    const setHospResponse = await fetch('/api/auth/set-hospital', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ hospCode: hospital.HospCode }),
                    });

                    if (setHospResponse.ok) {
                        await update({ hospCode: hospital.HospCode });
                    }
                } catch (err) {
                    console.log('Session update skipped:', err);
                }
            }

            setStatus('success');

            // Redirect to Register page after brief delay
            setTimeout(() => {
                router.push('/Register');
            }, 1500);

        } catch (error) {
            console.error('Error during redirect:', error);
            setStatus('error');
            setErrorMessage('Something went wrong. Please try again.');
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#FAFDF7' }}>
            <div className="max-w-md w-full mx-4">
                <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8 text-center">

                    {/* Loading State */}
                    {status === 'loading' && (
                        <>
                            <div className="w-16 h-16 mx-auto mb-6 relative">
                                <div className="absolute inset-0 rounded-full border-4 border-green-100"></div>
                                <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-green-600 animate-spin"></div>
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                                    </svg>
                                </div>
                            </div>
                            <h1 className="text-xl font-semibold text-gray-900 mb-2">
                                Finding Hospital
                            </h1>
                            <p className="text-gray-500 mb-4">
                                Looking up <span className="font-mono bg-gray-100 px-2 py-0.5 rounded text-green-700">{params?.HospCode}</span>
                            </p>
                            <div className="flex items-center justify-center gap-1.5">
                                <div className="w-2 h-2 bg-green-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                                <div className="w-2 h-2 bg-green-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                                <div className="w-2 h-2 bg-green-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                            </div>
                        </>
                    )}

                    {/* Success State */}
                    {status === 'success' && (
                        <>
                            <div className="w-16 h-16 mx-auto mb-6 bg-green-100 rounded-full flex items-center justify-center">
                                <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                            </div>
                            <h1 className="text-xl font-semibold text-gray-900 mb-2">
                                Hospital Found!
                            </h1>
                            <p className="text-gray-600 mb-4">
                                {hospitalName}
                            </p>
                            <div className="bg-green-50 border border-green-100 rounded-lg px-4 py-3 mb-4">
                                <p className="text-sm text-green-700">
                                    Redirecting you to registration...
                                </p>
                            </div>
                            <div className="flex items-center justify-center gap-1.5">
                                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" style={{ animationDelay: '200ms' }}></div>
                                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" style={{ animationDelay: '400ms' }}></div>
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
                                    className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-lg font-medium transition-colors"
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
