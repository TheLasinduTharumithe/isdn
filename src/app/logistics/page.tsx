// src/app/logistics/page.tsx
"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
    Truck,
    MapPin,
    Activity,
    Sparkles,
    ShieldCheck,
    ChevronRight,
    PackageCheck,
    Navigation,
    Radar,
} from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

export default function LogisticsDashboardPage() {
    const reduce = useReducedMotion();

    const fadeUp = reduce
        ? {}
        : {
            initial: { opacity: 0, y: 12 },
            animate: { opacity: 1, y: 0 },
            transition: { duration: 0.45 },
        };

    const surface =
        "relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06] shadow-[0_18px_60px_-30px_rgba(0,0,0,0.7)] backdrop-blur-xl";

    return (
        <ProtectedRoute allowRoles={["logistics"]}>
            <div className="relative space-y-6 text-white">
                {/* Premium background */}
                <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
                    <div className="absolute -top-40 left-1/2 h-[520px] w-[920px] -translate-x-1/2 rounded-full bg-gradient-to-r from-cyan-500/18 via-violet-500/18 to-amber-500/18 blur-3xl" />
                    <div className="absolute inset-0 bg-[radial-gradient(900px_circle_at_25%_15%,rgba(34,211,238,0.12),transparent_55%),radial-gradient(800px_circle_at_75%_20%,rgba(167,139,250,0.12),transparent_55%),radial-gradient(700px_circle_at_60%_85%,rgba(251,191,36,0.10),transparent_55%)]" />
                    <div className="absolute inset-0 opacity-[0.12] [background-image:radial-gradient(rgba(255,255,255,0.9)_1px,transparent_1px)] [background-size:18px_18px]" />
                </div>

                {/* Header */}
                <motion.div {...fadeUp} className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-xs text-white/70 backdrop-blur">
                            <ShieldCheck className="h-4 w-4 text-cyan-200" />
                            Logistics • Dashboard
                            <span className="ml-1 inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-white/70">
                <Sparkles className="h-3.5 w-3.5" />
                Premium UI
              </span>
                        </div>

                        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                            Logistics Dashboard
                        </h1>
                        <p className="mt-1 text-sm text-white/70">
                            Manage, monitor, and track deliveries assigned to your distribution centre.
                        </p>
                    </div>

                    <div className="hidden items-center gap-2 sm:flex">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/70">
              <Radar className="h-4 w-4 text-white/70" />
              Live tracking ready
            </span>
                        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/70">
              <Activity className="h-4 w-4 text-white/70" />
              Status updates
            </span>
                    </div>
                </motion.div>

                {/* Cards */}
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    <motion.div
                        initial={reduce ? false : { opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.35, delay: 0.05 }}
                        className={surface}
                    >
                        {/* glow */}
                        <div aria-hidden className="pointer-events-none absolute -left-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-3xl" />

                        <div className="relative p-6">
                            <div className="flex items-start justify-between gap-3">
                                <div className="grid h-12 w-12 place-items-center rounded-3xl border border-white/10 bg-white/5">
                                    <Truck className="h-6 w-6 text-white/85" />
                                </div>

                                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white/75">
                    <MapPin className="h-3.5 w-3.5" />
                    Live location
                  </span>
                                </div>
                            </div>

                            <h2 className="mt-4 text-lg font-semibold text-white">Deliveries</h2>
                            <p className="mt-2 text-sm text-white/70">
                                View delivery list, update live driver location, and track delivery status end-to-end.
                            </p>

                            <div className="mt-4 grid grid-cols-3 gap-2">
                                <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
                                    <div className="text-xs text-white/60">Tracking</div>
                                    <div className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-white/85">
                                        <Navigation className="h-3.5 w-3.5" />
                                        GPS
                                    </div>
                                </div>
                                <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
                                    <div className="text-xs text-white/60">Updates</div>
                                    <div className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-white/85">
                                        <Activity className="h-3.5 w-3.5" />
                                        Real-time
                                    </div>
                                </div>
                                <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
                                    <div className="text-xs text-white/60">Status</div>
                                    <div className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-white/85">
                                        <PackageCheck className="h-3.5 w-3.5" />
                                        Verified
                                    </div>
                                </div>
                            </div>

                            <div className="mt-5">
                                <Link
                                    href="/logistics/deliveries"
                                    className={cx(
                                        "group inline-flex w-full items-center justify-between rounded-2xl border border-white/10",
                                        "bg-white text-black px-4 py-2.5 text-sm font-semibold shadow-sm",
                                        "transition hover:bg-white/90 focus:outline-none focus:ring-2 focus:ring-white/20"
                                    )}
                                >
                  <span className="inline-flex items-center gap-2">
                    <Truck className="h-4 w-4" />
                    View Deliveries
                  </span>
                                    <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                                </Link>
                            </div>

                            <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-3 text-xs text-white/70">
                                Tip: keep driver location updates frequent for smooth live tracking.
                            </div>
                        </div>
                    </motion.div>
                </div>
            </div>
        </ProtectedRoute>
    );
}