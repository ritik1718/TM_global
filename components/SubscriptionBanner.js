'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import { AlertTriangle, CreditCard, X } from 'lucide-react';
import Link from 'next/link';

/**
 * SubscriptionBanner
 * Fetches hospital subscription status and shows a dismissible top banner
 * if the subscription has expired. Admins get a "Recharge" CTA;
 * other roles see a "Contact Admin" message.
 */
export default function SubscriptionBanner() {
    const { data: session } = useSession();
    const { hospCode } = useHospCode();
    const [expired, setExpired] = useState(false);
    const [dismissed, setDismissed] = useState(false);

    useEffect(() => {
        const checkSubscription = async () => {
            if (!hospCode) return;
            try {
                const res = await fetch(`/api/get-hospital/${hospCode}`);
                if (res.ok) {
                    const data = await res.json();
                    if (data.isSubscribed === false) setExpired(true);
                }
            } catch (err) {
                console.error('SubscriptionBanner: failed to check status', err);
            }
        };
        checkSubscription();
    }, [hospCode]);

    if (!expired || dismissed) return null;

    const role = session?.user?.role;
    const isAdmin = role === 'admin';

    return (
        <div className="w-full bg-amber-50 border-b border-amber-200 px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center shrink-0">
                    <AlertTriangle size={16} className="text-amber-600" />
                </div>
                <div className="min-w-0">
                    <p className="text-sm font-bold text-amber-900 leading-tight">
                        Hospital Subscription Expired
                    </p>
                    <p className="text-xs text-amber-700 leading-snug">
                        {isAdmin
                            ? 'Renew your plan to restore full access for your entire team.'
                            : 'Write operations are suspended. Contact your hospital administrator to recharge.'}
                    </p>
                </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
                {isAdmin && (
                    <Link
                        href="/subscription-expired"
                        className="flex items-center gap-1.5 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold px-4 py-2 rounded-lg transition-all shadow-sm active:scale-[0.98]"
                    >
                        <CreditCard size={13} />
                        Recharge Now
                    </Link>
                )}
                <button
                    onClick={() => setDismissed(true)}
                    className="p-1.5 text-amber-500 hover:text-amber-700 hover:bg-amber-100 rounded-lg transition-colors"
                    aria-label="Dismiss"
                >
                    <X size={15} />
                </button>
            </div>
        </div>
    );
}
