// lib/hooks/useHospCode.js
'use client';
import { useSession } from 'next-auth/react';
import { useState, useEffect, useRef } from 'react';
import { invalidateHospitalCache } from '@/app/lib/apiCache';

export function useHospCode() {
    const { data: session, status, update } = useSession();
    const [hospCode, setHospCode] = useState(null);
    const [hospitalName, setHospitalName] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    
    useEffect(() => {
        // Wait for auth to finish loading
        if (status === 'loading') {
            setIsLoading(true);
            return;
        }

        // ✅ Tier 5 / Single Hospital Mode: Force hospCode from env if available
        const envHospCode = process.env.NEXT_PUBLIC_TIER5_HOSPCODE;
        if (envHospCode) {
            console.log('useHospCode: Tier 5 detected, using ENV hospCode:', envHospCode);
            setHospCode(envHospCode);
            
            if (typeof window !== 'undefined') {
                localStorage.setItem('selectedHospCode', envHospCode);
                const storedName = localStorage.getItem('selectedHospitalName');
                setHospitalName(storedName);
            }
            
            // Sync with session if user is logged in but doesn't have the right hospCode yet
            if (session?.user && session.user.hospCode !== envHospCode) {
                update({ hospCode: envHospCode });
            }
            
            setIsLoading(false);
            return;
        }

        // ✅ Priority 1: User logged in with hospCode in JWT session
        if (session?.user?.hospCode) {
            console.log('useHospCode: Using JWT hospCode:', session.user.hospCode);
            setHospCode(session.user.hospCode);
            
            // Sync localStorage with JWT
            if (typeof window !== 'undefined') {
                localStorage.setItem('selectedHospCode', session.user.hospCode);
                
                // Get hospital name from localStorage if available
                const storedName = localStorage.getItem('selectedHospitalName');
                setHospitalName(storedName);
            }
            
            setIsLoading(false);
            return;
        }

        // ✅ Priority 2: User logged in but NO hospCode in JWT
        // Check localStorage and update JWT if found
        if (session?.user && !session.user.hospCode) {
            console.log('useHospCode: User logged in but no JWT hospCode, checking localStorage...');
            
            if (typeof window !== 'undefined') {
                const storedHospCode = localStorage.getItem('selectedHospCode');
                const storedHospitalName = localStorage.getItem('selectedHospitalName');
                
                if (storedHospCode) {
                    console.log('useHospCode: Found in localStorage, updating JWT...');
                    setHospCode(storedHospCode);
                    setHospitalName(storedHospitalName);
                    
                    // ✅ Update JWT session with localStorage hospCode
                    update({ hospCode: storedHospCode }).then(() => {
                        console.log('useHospCode: JWT updated with hospCode from localStorage');
                    });
                } else {
                    console.log('useHospCode: No hospCode in JWT or localStorage');
                    setHospCode(null);
                    setHospitalName(null);
                }
            }
            
            setIsLoading(false);
            return;
        }

        // ✅ Priority 3: User NOT logged in (guest mode)
        // Only use localStorage
        if (!session?.user) {
            console.log('useHospCode: Guest mode, using localStorage only');
            
            if (typeof window !== 'undefined') {
                const storedHospCode = localStorage.getItem('selectedHospCode');
                const storedHospitalName = localStorage.getItem('selectedHospitalName');
                
                if (storedHospCode) {
                    console.log('useHospCode: Guest accessing hospital:', storedHospCode);
                    setHospCode(storedHospCode);
                    setHospitalName(storedHospitalName);
                } else {
                    console.log('useHospCode: No hospital selected (guest)');
                    setHospCode(null);
                    setHospitalName(null);
                }
            }
            
            setIsLoading(false);
            return;
        }

        // ✅ Fallback: No hospCode found anywhere
        setIsLoading(false);
        
    }, [session, status, update]);

    // ✅ Clear hospCode on logout
    useEffect(() => {
        if (status === 'unauthenticated') {
            console.log('useHospCode: User logged out');
            // Keep localStorage for guest access
            // If you want to clear on logout, uncomment these:
            // localStorage.removeItem('selectedHospCode');
            // localStorage.removeItem('selectedHospitalName');
            // setHospCode(null);
            // setHospitalName(null);
        }
    }, [status]);

    // Helper function to manually update hospCode
    const updateHospCode = async (newHospCode, newHospitalName) => {
        console.log('useHospCode: Manually updating hospCode:', newHospCode);

        // ✅ Invalidate cache for the OLD hospCode before switching
        if (hospCode && hospCode !== newHospCode) {
            invalidateHospitalCache(hospCode);
            console.log('useHospCode: Cache invalidated for old hospCode:', hospCode);
        }

        // Update local state
        setHospCode(newHospCode);
        setHospitalName(newHospitalName);

        // Update localStorage
        if (typeof window !== 'undefined') {
            localStorage.setItem('selectedHospCode', newHospCode);
            if (newHospitalName) {
                localStorage.setItem('selectedHospitalName', newHospitalName);
            }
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
        
        if (typeof window !== 'undefined') {
            localStorage.removeItem('selectedHospCode');
            localStorage.removeItem('selectedHospitalName');
        }
    };
    
    return { 
        hospCode, 
        hospitalName, 
        isLoading, 
        updateHospCode,  // Helper to manually update
        clearHospCode    // Helper to clear
    };
}
