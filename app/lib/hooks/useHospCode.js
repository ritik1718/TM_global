// lib/hooks/useHospCode.js
'use client';
import { useSession } from 'next-auth/react';
import { useState, useEffect, useRef } from 'react';
import { invalidateHospitalCache } from '@/app/lib/apiCache';

export function useHospCode() {
    const { data: session, status, update } = useSession();

    const [hospCode, setHospCode] = useState(null);
    const [hospitalName, setHospitalName] = useState(null);
    const [hospitalData, setHospitalData] = useState(null);
    const [hospitalLogo, setHospitalLogo] = useState(null);
    const [isLoading, setIsLoading] = useState(true);

    // Initial client mount: safely read localStorage without SSR hydration mismatch
    useEffect(() => {
        if (typeof window !== 'undefined') {
            const storedCode = localStorage.getItem('selectedHospCode');
            const storedName = localStorage.getItem('selectedHospitalName');
            if (storedCode) {
                setHospCode(storedCode);
                if (storedName) setHospitalName(storedName);
                try {
                    const storedRaw = localStorage.getItem('selectedHospitalData');
                    if (storedRaw) {
                        const parsed = JSON.parse(storedRaw);
                        if (parsed && (parsed.HospCode?.toUpperCase() === storedCode?.toUpperCase())) {
                            setHospitalData(parsed);
                            setHospitalLogo(parsed.logo?.url || null);
                        }
                    }
                } catch (e) {
                    console.warn('Failed to parse cached hospital data', e);
                }
            }
        }
    }, []);


    // ✅ Listen for cross-component updates (e.g. Navbar updating when page selects a hospital)
    useEffect(() => {
        const handleSync = (event) => {
            const { hospCode: code, hospitalName: name, hospitalLogo: logo, hospitalData: data } = event.detail || {};
            if (code) {
                setHospCode(code);
                if (name) setHospitalName(name);
                if (data) {
                    setHospitalData(data);
                    setHospitalLogo(data.logo?.url || null);
                } else if (logo) {
                    setHospitalLogo(logo);
                } else {
                    syncHospitalData(code);
                }
            } else {
                setHospCode(null);
                setHospitalName(null);
                setHospitalLogo(null);
                setHospitalData(null);
            }
        };

        const handleStorage = (e) => {
            if (e.key === 'selectedHospCode') {
                const code = localStorage.getItem('selectedHospCode');
                const name = localStorage.getItem('selectedHospitalName');
                setHospCode(code);
                setHospitalName(name);
                syncHospitalData(code);
            }
        };

        window.addEventListener('hospCodeUpdated', handleSync);
        window.addEventListener('storage', handleStorage);

        return () => {
            window.removeEventListener('hospCodeUpdated', handleSync);
            window.removeEventListener('storage', handleStorage);
        };
    }, []);

    // Helper to sync hospital data from Redis/API into memory and localStorage
    const syncHospitalData = async (code) => {
        if (!code) {
            setHospitalData(null);
            setHospitalLogo(null);
            return;
        }

        // Try reading fast from localStorage first
        if (typeof window !== 'undefined') {
            try {
                const storedRaw = localStorage.getItem('selectedHospitalData');
                if (storedRaw) {
                    const parsed = JSON.parse(storedRaw);
                    if (parsed && (parsed.HospCode?.toUpperCase() === code?.toUpperCase())) {
                        setHospitalData(parsed);
                        setHospitalLogo(parsed.logo?.url || null);
                        if (parsed.Hospitalname) setHospitalName(parsed.Hospitalname);
                    }
                }
            } catch (e) {
                console.warn('Failed to parse cached hospital data from localStorage', e);
            }
        }

        // Fetch fresh from API (which is backed by Redis!)
        try {
            const res = await fetch(`/api/get-hospital/${encodeURIComponent(code)}`);
            if (res.ok) {
                const data = await res.json();
                if (data && data.HospCode) {
                    setHospitalData(data);
                    setHospitalLogo(data.logo?.url || null);
                    if (data.Hospitalname) setHospitalName(data.Hospitalname);
                    if (typeof window !== 'undefined') {
                        localStorage.setItem('selectedHospitalData', JSON.stringify(data));
                        localStorage.setItem('selectedHospitalName', data.Hospitalname);
                        // Notify other components of the fresh data
                        window.dispatchEvent(new CustomEvent('hospCodeUpdated', {
                            detail: {
                                hospCode: data.HospCode,
                                hospitalName: data.Hospitalname,
                                hospitalLogo: data.logo?.url || null,
                                hospitalData: data
                            }
                        }));
                    }
                }
            }
        } catch (err) {
            console.error('useHospCode: Error syncing hospital data from Redis/API:', err);
        }
    };

    
    useEffect(() => {
        // Wait for auth to finish loading
        if (status === 'loading') {
            setIsLoading(true);
            return;
        }

        let activeCode = null;

        // ✅ Tier 5 / Single Hospital Mode: Force hospCode from env if available
        const envHospCode = process.env.NEXT_PUBLIC_TIER5_HOSPCODE;
        if (envHospCode) {
            console.log('useHospCode: Tier 5 detected, using ENV hospCode:', envHospCode);
            setHospCode(envHospCode);
            activeCode = envHospCode;
            
            if (typeof window !== 'undefined') {
                localStorage.setItem('selectedHospCode', envHospCode);
                const storedName = localStorage.getItem('selectedHospitalName');
                setHospitalName(storedName);
            }
            
            if (session?.user && session.user.hospCode !== envHospCode) {
                update({ hospCode: envHospCode });
            }
            
            syncHospitalData(envHospCode);
            setIsLoading(false);
            return;
        }

        // ✅ Priority 1: User logged in with hospCode in JWT session
        if (session?.user?.hospCode) {
            console.log('useHospCode: Using JWT hospCode:', session.user.hospCode);
            setHospCode(session.user.hospCode);
            activeCode = session.user.hospCode;
            
            if (typeof window !== 'undefined') {
                localStorage.setItem('selectedHospCode', session.user.hospCode);
                const storedName = localStorage.getItem('selectedHospitalName');
                setHospitalName(storedName);
            }
            
            syncHospitalData(session.user.hospCode);
            setIsLoading(false);
            return;
        }

        // ✅ Priority 2: User logged in but NO hospCode in JWT
        if (session?.user && !session.user.hospCode) {
            console.log('useHospCode: User logged in but no JWT hospCode, checking localStorage...');
            
            if (typeof window !== 'undefined') {
                const storedHospCode = localStorage.getItem('selectedHospCode');
                const storedHospitalName = localStorage.getItem('selectedHospitalName');
                
                if (storedHospCode) {
                    console.log('useHospCode: Found in localStorage, updating JWT...');
                    setHospCode(storedHospCode);
                    setHospitalName(storedHospitalName);
                    activeCode = storedHospCode;
                    
                    update({ hospCode: storedHospCode }).then(() => {
                        console.log('useHospCode: JWT updated with hospCode from localStorage');
                    });
                    syncHospitalData(storedHospCode);
                } else {
                    console.log('useHospCode: No hospCode in JWT or localStorage');
                    setHospCode(null);
                    setHospitalName(null);
                    setHospitalLogo(null);
                    setHospitalData(null);
                }
            }
            
            setIsLoading(false);
            return;
        }

        // ✅ Priority 3: User NOT logged in (guest mode)
        if (!session?.user) {
            console.log('useHospCode: Guest mode, using localStorage only');
            
            if (typeof window !== 'undefined') {
                const storedHospCode = localStorage.getItem('selectedHospCode');
                const storedHospitalName = localStorage.getItem('selectedHospitalName');
                
                if (storedHospCode) {
                    console.log('useHospCode: Guest accessing hospital:', storedHospCode);
                    setHospCode(storedHospCode);
                    setHospitalName(storedHospitalName);
                    activeCode = storedHospCode;
                    syncHospitalData(storedHospCode);
                } else {
                    console.log('useHospCode: No hospital selected (guest)');
                    setHospCode(null);
                    setHospitalName(null);
                    setHospitalLogo(null);
                    setHospitalData(null);
                }
            }
            
            setIsLoading(false);
            return;
        }

        setIsLoading(false);
        
    }, [session, status, update]);

    // Helper function to manually update hospCode
    const updateHospCode = async (newHospCode, newHospitalName, fullHospitalData = null) => {
        console.log('useHospCode: Manually updating hospCode:', newHospCode);

        // ✅ Invalidate cache for the OLD hospCode before switching
        if (hospCode && hospCode !== newHospCode) {
            invalidateHospitalCache(hospCode);
            console.log('useHospCode: Cache invalidated for old hospCode:', hospCode);
        }

        // Update local state
        setHospCode(newHospCode);
        if (newHospitalName) setHospitalName(newHospitalName);

        if (fullHospitalData) {
            setHospitalData(fullHospitalData);
            setHospitalLogo(fullHospitalData.logo?.url || null);
            if (typeof window !== 'undefined') {
                localStorage.setItem('selectedHospitalData', JSON.stringify(fullHospitalData));
            }
        }

        // Update localStorage
        if (typeof window !== 'undefined') {
            localStorage.setItem('selectedHospCode', newHospCode);
            if (newHospitalName) {
                localStorage.setItem('selectedHospitalName', newHospitalName);
            }

            // 📢 Broadcast to all mounted components (Navbar, pages) to update synchronously
            window.dispatchEvent(new CustomEvent('hospCodeUpdated', {
                detail: {
                    hospCode: newHospCode,
                    hospitalName: newHospitalName,
                    hospitalLogo: fullHospitalData?.logo?.url || null,
                    hospitalData: fullHospitalData
                }
            }));
        }

        // If full hospital data wasn't provided, fetch it from Redis
        if (!fullHospitalData) {
            syncHospitalData(newHospCode);
        }

        // Update JWT if logged in
        if (session?.user) {
            await update({ hospCode: newHospCode });
            console.log('useHospCode: JWT updated');
        }
    };

    // Helper function to clear hospCode
    const clearHospCode = () => {
        console.log('useHospCode: Clearing hospCode');
        setHospCode(null);
        setHospitalName(null);
        setHospitalLogo(null);
        setHospitalData(null);
        
        if (typeof window !== 'undefined') {
            localStorage.removeItem('selectedHospCode');
            localStorage.removeItem('selectedHospitalName');
            localStorage.removeItem('selectedHospitalData');

            window.dispatchEvent(new CustomEvent('hospCodeUpdated', {
                detail: { hospCode: null, hospitalName: null, hospitalLogo: null, hospitalData: null }
            }));
        }
    };
    
    return { 
        hospCode, 
        hospitalName, 
        hospitalLogo,
        hospitalData,
        isLoading, 
        updateHospCode,
        clearHospCode
    };
}
