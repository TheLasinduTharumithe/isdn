// src/components/ProtectedRoute.tsx
"use client";

import * as React from "react";
import { useRouter, usePathname } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
    ShieldCheck,
    Lock,
    Loader2,
    TriangleAlert,
    ArrowLeft,
    LogIn,
} from "lucide-react";

import { auth } from "@/lib/firebase";
import { getUserDoc } from "@/services/users.service";
import { redirectByRole } from "@/lib/auth";
import type { Role, UserDoc } from "@/types";

type Props = {
    allowRoles?: Role[];
    children: React.ReactNode;

    /** Optional: customize loader text */
    loadingText?: string;

    /** Optional: show a tiny debug message for permission issues */
    showReason?: boolean;
};

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function roleLabel(r?: Role) {
    switch (r) {
        case "customer":
            return "Customer";
        case "rdc":
            return "RDC Staff";
        case "logistics":
            return "Logistics";
        case "ho":
            return "Head Office";
        default:
            return "User";
    }
}

export default function ProtectedRoute({
                                           allowRoles,
                                           children,
                                           loadingText = "Checking access…",
                                           showReason = false,
                                       }: Props) {
    const router = useRouter();
    const pathname = usePathname();
    const reduceMotion = useReducedMotion();

    const [loading, setLoading] = React.useState(true);
    const [userDoc, setUserDoc] = React.useState<UserDoc | null>(null);

    const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
    const [hint, setHint] = React.useState<string | null>(null);

    // prevent setState after unmount / double fires
    const alive = React.useRef(true);
    React.useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
        };
    }, []);

    React.useEffect(() => {
        // reset UI state when route protection target changes
        setErrorMsg(null);
        setHint(null);

        const unsub = onAuthStateChanged(auth, async (u) => {
            if (!alive.current) return;

            setLoading(true);
            setUserDoc(null);

            try {
                if (!u) {
                    if (!alive.current) return;
                    setHint("Sign in required.");
                    // preserve intended destination
                    const next = pathname ? `?next=${encodeURIComponent(pathname)}` : "";
                    router.replace(`/login${next}`);
                    return;
                }

                const doc = await getUserDoc(u.uid);

                // If user exists in Auth but not in Firestore, force to login/register again
                if (!doc?.role) {
                    if (!alive.current) return;
                    setHint("Profile not found. Please register again.");
                    router.replace("/login");
                    return;
                }

                // Check role permission if allowRoles provided
                if (allowRoles && allowRoles.length > 0 && !allowRoles.includes(doc.role)) {
                    if (!alive.current) return;

                    setHint(
                        `You're signed in as ${roleLabel(doc.role)}. Redirecting to your dashboard…`
                    );

                    router.replace(redirectByRole(doc.role));
                    return;
                }

                if (!alive.current) return;
                setUserDoc(doc);
            } catch (e: any) {
                if (!alive.current) return;
                const msg = String(e?.message ?? "Unable to verify access.");
                setErrorMsg(msg);
                router.replace("/login");
            } finally {
                if (!alive.current) return;
                setLoading(false);
            }
        });

        return () => unsub();
    }, [router, allowRoles, pathname]);

    if (loading) {
        return (
            <div className="flex min-h-[60vh] items-center justify-center px-4">
                <motion.div
                    initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                    animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                    className={cx(
                        "relative w-full max-w-md overflow-hidden rounded-3xl",
                        "border border-white/10 bg-white/[0.06] backdrop-blur-xl",
                        "shadow-[0_22px_90px_-52px_rgba(0,0,0,0.85)]"
                    )}
                >
                    {/* glow */}
                    <div
                        aria-hidden
                        className="pointer-events-none absolute -inset-10 bg-gradient-to-br from-cyan-500/14 via-white/6 to-transparent opacity-90"
                    />
                    {/* grid */}
                    <div
                        aria-hidden
                        className="pointer-events-none absolute inset-0 opacity-[0.06]"
                        style={{
                            backgroundImage:
                                "linear-gradient(to right, rgba(255,255,255,.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,.35) 1px, transparent 1px)",
                            backgroundSize: "22px 22px",
                        }}
                    />

                    <div className="relative p-6">
                        <div className="flex items-start gap-3">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15">
                <ShieldCheck className="h-5 w-5 text-white/80" />
              </span>

                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                    <h2 className="text-base font-semibold text-white/90">
                                        Secured Area
                                    </h2>
                                    <span className="inline-flex items-center gap-2 rounded-full bg-white/8 px-2.5 py-1 text-[11px] font-medium text-white/70 ring-1 ring-white/10">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Verifying
                  </span>
                                </div>
                                <p className="mt-1 text-sm text-white/60">{loadingText}</p>
                            </div>
                        </div>

                        {/* skeleton */}
                        <div className="mt-5 space-y-3">
                            <div className="h-5 w-2/3 rounded-lg bg-white/10" />
                            <div className="h-4 w-full rounded-lg bg-white/10" />
                            <div className="h-4 w-5/6 rounded-lg bg-white/10" />
                            <div className="h-10 w-1/2 rounded-2xl bg-white/10" />
                        </div>

                        <p className="mt-4 text-xs text-white/45">
                            Tip: If you just updated Firestore rules, do a hard refresh.
                        </p>
                    </div>
                </motion.div>
            </div>
        );
    }

    // If not authorized, the effect already redirected
    if (!userDoc) {
        // premium fallback panel (rarely visible; redirect usually happens immediately)
        return (
            <div className="flex min-h-[60vh] items-center justify-center px-4">
                <AnimatePresence>
                    <motion.div
                        initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                        animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                        exit={reduceMotion ? undefined : { opacity: 0, y: 10 }}
                        className={cx(
                            "relative w-full max-w-md overflow-hidden rounded-3xl",
                            "border border-white/10 bg-white/[0.06] backdrop-blur-xl",
                            "shadow-[0_22px_90px_-52px_rgba(0,0,0,0.85)]"
                        )}
                    >
                        <div
                            aria-hidden
                            className="pointer-events-none absolute -inset-10 bg-gradient-to-br from-rose-500/12 via-white/6 to-transparent opacity-90"
                        />
                        <div className="relative p-6">
                            <div className="flex items-start gap-3">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15">
                  <Lock className="h-5 w-5 text-white/80" />
                </span>

                                <div className="min-w-0">
                                    <h2 className="text-base font-semibold text-white/90">
                                        Access denied
                                    </h2>
                                    <p className="mt-1 text-sm text-white/60">
                                        {hint ?? "Redirecting to login…"}
                                    </p>

                                    {showReason && errorMsg ? (
                                        <div className="mt-3 rounded-2xl border border-rose-300/20 bg-rose-500/10 p-3 text-xs text-rose-100">
                                            <div className="flex items-start gap-2">
                                                <TriangleAlert className="mt-0.5 h-4 w-4" />
                                                <div className="min-w-0">
                                                    <div className="font-semibold">Reason</div>
                                                    <div className="mt-0.5 break-words">{errorMsg}</div>
                                                </div>
                                            </div>
                                        </div>
                                    ) : null}
                                </div>
                            </div>

                            <div className="mt-5 grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={() => router.back()}
                                    className={cx(
                                        "inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold",
                                        "bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/14",
                                        "transition motion-reduce:transition-none"
                                    )}
                                >
                                    <ArrowLeft className="h-4 w-4" />
                                    Back
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        const next = pathname ? `?next=${encodeURIComponent(pathname)}` : "";
                                        router.replace(`/login${next}`);
                                    }}
                                    className={cx(
                                        "inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold",
                                        "bg-cyan-500/90 text-slate-950 hover:bg-cyan-400",
                                        "ring-1 ring-white/10 shadow-[0_12px_30px_-18px_rgba(34,211,238,0.9)]",
                                        "transition motion-reduce:transition-none"
                                    )}
                                >
                                    <LogIn className="h-4 w-4" />
                                    Login
                                </button>
                            </div>
                        </div>
                    </motion.div>
                </AnimatePresence>
            </div>
        );
    }

    return <>{children}</>;
}