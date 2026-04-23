'use client';

export default function Loader({
    variant = 'section',
    message = 'Loading Hospital Data...',
    submessage = 'Please wait while we fetch your information',
    className = '',
}) {
    // ── Button variant (tiny inline spinner) ─────────────────────────────────
    if (variant === 'button') {
        return (
            <svg className="w-5 h-5 animate-spin text-current" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="8" />
                <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeWidth="8" strokeDasharray="80 200" strokeLinecap="round" />
            </svg>
        );
    }

    // ── Inline variant (small spinner + text) ────────────────────────────────
    if (variant === 'inline') {
        return (
            <div className={`flex items-center gap-3 ${className}`}>
                <div className="relative w-6 h-6">
                    <svg className="w-full h-full animate-spin" viewBox="0 0 100 100">
                        <circle cx="50" cy="50" r="45" fill="none" stroke="#DBEAFE" strokeWidth="10" />
                        <circle cx="50" cy="50" r="45" fill="none" stroke="#2563EB" strokeWidth="10" strokeDasharray="70 220" strokeLinecap="round" />
                        <circle cx="50" cy="50" r="45" fill="none" stroke="#0D9488" strokeWidth="10" strokeDasharray="40 240" strokeDashoffset="-90" strokeLinecap="round" />
                    </svg>
                </div>
                {message && <span className="text-sm font-medium text-slate-700">{message}</span>}
            </div>
        );
    }

    // ── Core Layout for Section / Fullpage ───────────────────────────────────
    const Layout = ({ isFullpage }) => (
        <div className={`flex flex-col items-center justify-center ${isFullpage ? 'min-h-screen bg-white/90 backdrop-blur-sm fixed inset-0 z-50' : 'py-16'} ${className}`}>
            <div className="flex flex-col items-center justify-center text-center animate-in fade-in zoom-in duration-500">
                {/* Custom Dual-Tone Circular Loader matching the provided mockup */}
                <div className="relative w-24 h-24 mb-8">
                    <svg className="w-full h-full animate-spin" viewBox="0 0 100 100" style={{ animationDuration: '1.2s' }}>
                        {/* Background light blue track */}
                        <circle cx="50" cy="50" r="45" fill="none" stroke="#DBEAFE" strokeWidth="6" />
                        {/* Main blue advancing stroke */}
                        <circle cx="50" cy="50" r="45" fill="none" stroke="#2563EB" strokeWidth="6" strokeDasharray="60 220" strokeDashoffset="25" strokeLinecap="round" />
                        {/* Secondary teal advancing stroke */}
                        <circle cx="50" cy="50" r="45" fill="none" stroke="#0D9488" strokeWidth="6" strokeDasharray="40 240" strokeDashoffset="-50" strokeLinecap="round" />
                    </svg>
                </div>
                
                {/* Main Heading Text */}
                {message && (
                    <h3 className="text-2xl font-semibold text-slate-800 tracking-tight mb-2">
                        {message}
                    </h3>
                )}
                
                {/* Subtitle Text */}
                {submessage && (
                    <p className="text-base text-slate-500 font-medium max-w-sm">
                        {submessage}
                    </p>
                )}
            </div>
        </div>
    );

    if (variant === 'fullpage') {
        return <Layout isFullpage={true} />;
    }

    // Default to Section variant
    return <Layout isFullpage={false} />;
}
