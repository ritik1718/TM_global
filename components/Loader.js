'use client';

/**
 * ─── Loader — Unified Loading Component ────────────────────────────────────
 *
 * A single component that replaces all scattered animate-spin divs, Loader2
 * imports, and hand-written SVG spinners across the project.
 *
 * ── Variants ────────────────────────────────────────────────────────────────
 *
 *  "fullpage"  — Centers in the viewport (h-screen). Use for page-level loads.
 *  "section"   — Centers inside its parent container. Use inside cards/panels.
 *  "inline"    — Flex-row with spinner + text. Use inside buttons or small areas.
 *  "button"    — Tiny inline spinner only, designed for inside <button> labels.
 *
 * ── Props ───────────────────────────────────────────────────────────────────
 *
 *  variant      "fullpage" | "section" | "inline" | "button"     default: "section"
 *  message      string — label shown below (fullpage/section) or beside (inline)
 *  color        "green" | "blue" | "violet" | "white" | "amber"  default: "green"
 *  size         "xs" | "sm" | "md" | "lg" | "xl"                 default: "md"
 *  className    Extra Tailwind classes appended to the wrapper
 *
 * ── Usage Examples ──────────────────────────────────────────────────────────
 *
 *  // Full page
 *  <Loader variant="fullpage" message="Loading dashboard..." />
 *
 *  // Inside a section / card
 *  <Loader variant="section" color="blue" message="Fetching patients..." />
 *
 *  // Inline (next to text)
 *  <Loader variant="inline" size="sm" message="Saving..." />
 *
 *  // Inside a button label  (pair with flex items-center gap-2 on the button)
 *  <button disabled className="flex items-center gap-2 ...">
 *    <Loader variant="button" color="white" />
 *    Processing
 *  </button>
 *
 * ── NOT auto-applied ────────────────────────────────────────────────────────
 *  Import and use this only in pages you are explicitly updating.
 *  import Loader from '@/components/Loader';
 */

// ── Color map ──────────────────────────────────────────────────────────────
const COLOR = {
    green:  { ring: 'border-green-100',  spin: 'border-t-green-600',  text: 'text-green-600',  dot: 'bg-green-600'  },
    blue:   { ring: 'border-blue-100',   spin: 'border-t-blue-600',   text: 'text-blue-600',   dot: 'bg-blue-600'   },
    violet: { ring: 'border-violet-100', spin: 'border-t-violet-600', text: 'text-violet-600', dot: 'bg-violet-600' },
    amber:  { ring: 'border-amber-100',  spin: 'border-t-amber-500',  text: 'text-amber-600',  dot: 'bg-amber-500'  },
    white:  { ring: 'border-white/20',   spin: 'border-t-white',      text: 'text-white',       dot: 'bg-white'      },
};

// ── Size map ───────────────────────────────────────────────────────────────
const SIZE = {
    xs: { spinner: 'w-4 h-4',   border: 'border-2', text: 'text-xs' },
    sm: { spinner: 'w-6 h-6',   border: 'border-2', text: 'text-sm' },
    md: { spinner: 'w-10 h-10', border: 'border-4', text: 'text-sm' },
    lg: { spinner: 'w-14 h-14', border: 'border-4', text: 'text-base' },
    xl: { spinner: 'w-20 h-20', border: 'border-[5px]', text: 'text-base' },
};

// ── Spinner circle ─────────────────────────────────────────────────────────
function Spinner({ color = 'green', size = 'md' }) {
    const c = COLOR[color] || COLOR.green;
    const s = SIZE[size]   || SIZE.md;
    return (
        <div
            className={`${s.spinner} ${s.border} rounded-full ${c.ring} ${c.spin} animate-spin flex-shrink-0`}
            role="status"
            aria-label="Loading"
        />
    );
}

// ── Pulsing dots (decorative, fullpage only) ───────────────────────────────
function PulsingDots({ color = 'green' }) {
    const c = COLOR[color] || COLOR.green;
    return (
        <div className="flex items-center gap-1.5 mt-1">
            {[0, 1, 2].map((i) => (
                <div
                    key={i}
                    className={`w-1.5 h-1.5 rounded-full ${c.dot} opacity-70`}
                    style={{ animation: `pulse 1.2s ease-in-out ${i * 0.2}s infinite` }}
                />
            ))}
        </div>
    );
}

// ── Main export ────────────────────────────────────────────────────────────
export default function Loader({
    variant   = 'section',
    message   = '',
    color     = 'green',
    size      = 'md',
    className = '',
}) {
    const c = COLOR[color] || COLOR.green;
    const s = SIZE[size]   || SIZE.md;

    // Button — bare spinner, no wrapper, for use inside button labels
    if (variant === 'button') {
        return <Spinner color={color} size={size || 'xs'} />;
    }

    // Inline — horizontal row [spinner] [message]
    if (variant === 'inline') {
        return (
            <span className={`inline-flex items-center gap-2 ${className}`}>
                <Spinner color={color} size={size || 'sm'} />
                {message && (
                    <span className={`${s.text} font-medium ${c.text}`}>{message}</span>
                )}
            </span>
        );
    }

    // Section — centered in parent, flexible height
    if (variant === 'section') {
        return (
            <div className={`flex flex-col items-center justify-center py-16 ${className}`}>
                <Spinner color={color} size={size} />
                {message && (
                    <p className={`mt-4 ${s.text} font-medium ${c.text}`}>{message}</p>
                )}
            </div>
        );
    }

    // Fullpage — centered in viewport
    return (
        <div className={`flex items-center justify-center min-h-screen bg-white/80 backdrop-blur-sm ${className}`}>
            <div className="flex flex-col items-center gap-4">
                {/* Layered ring effect for fullpage */}
                <div className="relative flex items-center justify-center">
                    {/* Outer faint ring */}
                    <div className={`absolute ${SIZE.xl.spinner} rounded-full border-4 ${c.ring} opacity-40`} />
                    {/* Spinning ring */}
                    <Spinner color={color} size="xl" />
                </div>

                {message && (
                    <>
                        <p className={`text-base font-semibold ${c.text} tracking-wide mt-1`}>{message}</p>
                        <PulsingDots color={color} />
                    </>
                )}
            </div>

            {/* Subtle pulse dot animation keyframes injected once */}
            <style>{`
                @keyframes pulse {
                    0%, 100% { opacity: 0.3; transform: scale(0.8); }
                    50%       { opacity: 1;   transform: scale(1.2); }
                }
            `}</style>
        </div>
    );
}
