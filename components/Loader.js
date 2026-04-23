'use client';

import React from 'react';

/**
 * A centralized, premium Loader component for unified loading states across the application.
 * Now featuring the "Time-Matters" brand identity.
 */
export default function Loader({
    variant = 'section',
    message = 'Loading Hospital Data...',
    submessage = 'Please wait while we fetch your information',
    className = '',
}) {
    // ── Button variant (tiny inline spinner) ─────────────────────────────────
    if (variant === 'button') {
        return (
            <svg className={`w-4 h-4 sm:w-5 sm:h-5 animate-spin text-current ${className}`} viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="10" />
                <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeWidth="10" strokeDasharray="80 200" strokeLinecap="round" />
            </svg>
        );
    }

    // ── Inline variant (small spinner + text) ────────────────────────────────
    if (variant === 'inline') {
        return (
            <div className={`flex items-center gap-2 sm:gap-3 transition-all duration-300 ${className}`}>
                <div className="relative w-5 h-5 sm:w-6 sm:h-6">
                    <svg className="w-full h-full animate-spin" viewBox="0 0 100 100">
                        <circle cx="50" cy="50" r="45" fill="none" stroke="#DBEAFE" strokeWidth="12" />
                        <circle cx="50" cy="50" r="45" fill="none" stroke="#2563EB" strokeWidth="12" strokeDasharray="70 220" strokeLinecap="round" />
                        <circle cx="50" cy="50" r="45" fill="none" stroke="#0D9488" strokeWidth="12" strokeDasharray="40 240" strokeDashoffset="-90" strokeLinecap="round" />
                    </svg>
                </div>
                {message && <span className="text-[12px] sm:text-sm font-bold text-slate-700 tracking-tight">{message}</span>}
            </div>
        );
    }

    // ── Core Layout for Section / Fullpage ───────────────────────────────────
    const Layout = ({ isFullpage }) => (
        <div className={`flex flex-col items-center justify-center transition-opacity duration-500 ${isFullpage ? 'min-h-[100dvh] bg-white/95 backdrop-blur-md fixed inset-0 z-[100]' : 'py-12 md:py-24'} ${className}`}>
            <style dangerouslySetInnerHTML={{__html: `
                @keyframes loading-bar {
                    0% { transform: translateX(-100%); }
                    100% { transform: translateX(250%); }
                }
            `}} />
            <div className="flex flex-col items-center justify-center text-center px-6">
                
                {/* Brand Identity */}
                <div className="mb-6 md:mb-8 flex flex-col items-center">
                    <h2 className="text-xl md:text-2xl font-black text-emerald-600 tracking-[0.3em] uppercase mb-1">Time-Matters</h2>
                    <div className="h-0.5 w-12 bg-emerald-500/30 rounded-full" />
                </div>

                {/* Custom Dual-Tone Circular Loader */}
                <div className="relative w-16 h-16 md:w-20 md:h-20 mb-6 md:mb-8">
                    <div className="absolute inset-0 bg-emerald-400/10 rounded-full animate-ping opacity-20" />
                    <svg className="w-full h-full animate-spin" viewBox="0 0 100 100" style={{ animationDuration: '1s' }}>
                        <circle cx="50" cy="50" r="45" fill="none" stroke="#F1F5F9" strokeWidth="6" />
                        <circle cx="50" cy="50" r="45" fill="none" stroke="#2563EB" strokeWidth="7" strokeDasharray="60 220" strokeDashoffset="25" strokeLinecap="round" />
                        <circle cx="50" cy="50" r="45" fill="none" stroke="#10B981" strokeWidth="7" strokeDasharray="40 240" strokeDashoffset="-50" strokeLinecap="round" />
                    </svg>
                </div>
                
                {/* Main Heading Text */}
                {message && (
                    <h3 className="text-xl md:text-2xl font-black text-gray-900 tracking-tight mb-2 drop-shadow-sm">
                        {message}
                    </h3>
                )}
                
                {/* Subtitle Text */}
                {submessage && (
                    <p className="text-[10px] md:text-xs text-gray-400 font-black uppercase tracking-[0.2em] opacity-80 max-w-xs md:max-w-md">
                        {submessage}
                    </p>
                )}

                {/* Decorative loading bar */}
                <div className="mt-8 md:mt-10 w-24 md:w-32 h-1 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500" style={{ width: '40%', animation: 'loading-bar 2s ease-in-out infinite' }} />
                </div>
            </div>
        </div>
    );

    if (variant === 'fullpage') {
        return <Layout isFullpage={true} />;
    }

    return <Layout isFullpage={false} />;
}
