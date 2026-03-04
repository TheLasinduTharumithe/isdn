// src/app/customer/page.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import { motion } from "framer-motion";
import { Package, ShoppingBag, ArrowRight, Sparkles, MapPin, Clock } from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";
import { auth } from "@/lib/firebase";
import { getUserDoc } from "@/services/users.service";
import type { UserDoc } from "@/types";

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function initials(name?: string | null) {
    const n = (name || "").trim();
    if (!n) return "CU";
    const parts = n.split(/\s+/).filter(Boolean);
    const a = parts[0]?.[0] || "C";
    const b = parts.length > 1 ? parts[parts.length - 1]?.[0] : "";
    return (a + b).toUpperCase();
}

const fadeUp = {
    hidden: { opacity: 0, y: 14, filter: "blur(6px)" },
    show: { opacity: 1, y: 0, filter: "blur(0px)" },
};

const stagger = {
    hidden: {},
    show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
};

function GlassCard({ className, children }: { className?: string; children: React.ReactNode }) {
    return (
        <div
            className={cx(
                "relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06] shadow-[0_20px_80px_-40px_rgba(0,0,0,0.8)] backdrop-blur-xl",
                "ring-1 ring-white/5",
                className
            )}
        >
            <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-cyan-500/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-28 -left-28 h-72 w-72 rounded-full bg-indigo-500/10 blur-3xl" />
            {children}
        </div>
    );
}

function ActionCard({
                        icon,
                        title,
                        desc,
                        href,
                        cta,
                        chips,
                    }: {
    icon: React.ReactNode;
    title: string;
    desc: string;
    href: string;
    cta: string;
    chips?: Array<{ icon: React.ReactNode; text: string }>;
}) {
    return (
        <motion.div variants={fadeUp}>
            <GlassCard className="p-6 sm:p-7">
                <div className="flex items-start gap-4">
                    <div className="grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.08] text-cyan-200 shadow-sm">
                        {icon}
                    </div>

                    <div className="min-w-0 flex-1">
                        <h2 className="text-lg font-semibold text-white">{title}</h2>
                        <p className="mt-1 text-sm leading-relaxed text-white/70">{desc}</p>

                        {!!chips?.length && (
                            <div className="mt-4 flex flex-wrap gap-2">
                                {chips.map((c, i) => (
                                    <span
                                        key={i}
                                        className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1 text-xs text-white/70"
                                    >
                    <span className="text-white/70">{c.icon}</span>
                                        {c.text}
                  </span>
                                ))}
                            </div>
                        )}

                        <div className="mt-5">
                            <Link
                                href={href}
                                className={cx(
                                    "group inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold",
                                    "bg-cyan-500/90 text-slate-950 hover:bg-cyan-400",
                                    "shadow-[0_12px_30px_-18px_rgba(34,211,238,0.9)]",
                                    "ring-1 ring-white/10 transition"
                                )}
                            >
                                {cta}
                                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                            </Link>
                        </div>
                    </div>
                </div>
            </GlassCard>
        </motion.div>
    );
}

function LoadingSkeleton() {
    return (
        <motion.div variants={fadeUp} className="grid gap-6 sm:grid-cols-2" aria-busy="true" aria-label="Loading dashboard">
            {[0, 1].map((i) => (
                <GlassCard key={i} className="p-6 sm:p-7">
                    <div className="flex items-start gap-4">
                        <div className="h-12 w-12 animate-pulse rounded-2xl bg-white/10" />
                        <div className="flex-1">
                            <div className="h-4 w-40 animate-pulse rounded bg-white/10" />
                            <div className="mt-3 h-3 w-full animate-pulse rounded bg-white/10" />
                            <div className="mt-2 h-3 w-5/6 animate-pulse rounded bg-white/10" />
                            <div className="mt-5 h-10 w-36 animate-pulse rounded-2xl bg-white/10" />
                        </div>
                    </div>
                </GlassCard>
            ))}
        </motion.div>
    );
}

export default function CustomerDashboardPage() {
    const [loading, setLoading] = React.useState(true);
    const [user, setUser] = React.useState<UserDoc | null>(null);

    React.useEffect(() => {
        let alive = true;

        // ✅ FIX: auth can be null during build/SSR in your setup
        if (!auth) {
            if (alive) {
                setUser(null);
                setLoading(false);
            }
            return () => {
                alive = false;
            };
        }

        const unsub = onAuthStateChanged(auth, async (u) => {
            try {
                if (!alive) return;

                if (!u) {
                    setUser(null);
                    setLoading(false);
                    return;
                }

                const doc = await getUserDoc(u.uid);
                if (!alive) return;

                setUser(doc);
                setLoading(false);
            } catch {
                // ✅ don’t crash UI if Firestore fails
                if (!alive) return;
                setUser(null);
                setLoading(false);
            }
        });

        return () => {
            alive = false;
            unsub();
        };
    }, []);

    const displayName = (user?.name || "").trim() || "Customer";

    return (
        <ProtectedRoute allowRoles={["customer"]}>
            <div className="relative">
                {/* Background */}
                <div className="pointer-events-none absolute inset-0 -z-10">
                    <div className="absolute inset-0 bg-gradient-to-b from-[#050B18] via-[#050B18] to-black" />
                    <div className="absolute -top-28 left-1/2 h-[28rem] w-[28rem] -translate-x-1/2 rounded-full bg-cyan-500/10 blur-3xl" />
                    <div className="absolute -bottom-32 right-10 h-[26rem] w-[26rem] rounded-full bg-indigo-500/10 blur-3xl" />
                </div>

                <motion.div initial="hidden" animate="show" variants={stagger} className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
                    {/* Header */}
                    <motion.div variants={fadeUp}>
                        <GlassCard className="p-6 sm:p-7">
                            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex items-center gap-4">
                                    <div className="relative">
                                        <div className="grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.08] text-sm font-bold text-white">
                                            {initials(user?.name)}
                                        </div>
                                        <div className="absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full border border-white/10 bg-cyan-500/90 text-slate-950 shadow">
                                            <Sparkles className="h-3.5 w-3.5" />
                                        </div>
                                    </div>

                                    <div>
                                        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                                            Welcome, {displayName} 👋
                                        </h1>
                                        <p className="mt-1 text-sm text-white/70">
                                            Manage your orders, browse products, and track deliveries in one place.
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-xs text-white/70">
                    <Clock className="h-3.5 w-3.5" />
                    Real-time updates
                  </span>
                                    <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-xs text-white/70">
                    <MapPin className="h-3.5 w-3.5" />
                    Delivery tracking
                  </span>
                                </div>
                            </div>
                        </GlassCard>
                    </motion.div>

                    {/* Content */}
                    <div className="mt-6">
                        {loading ? (
                            <LoadingSkeleton />
                        ) : (
                            <motion.div variants={stagger} className="grid gap-6 sm:grid-cols-2">
                                <ActionCard
                                    icon={<Package className="h-6 w-6" />}
                                    title="My Orders"
                                    desc="View your previous orders, payment status, and delivery progress."
                                    href="/customer/orders"
                                    cta="View Orders"
                                    chips={[
                                        { icon: <Clock className="h-3.5 w-3.5" />, text: "Status updates" },
                                        { icon: <MapPin className="h-3.5 w-3.5" />, text: "Track delivery" },
                                    ]}
                                />

                                <ActionCard
                                    icon={<ShoppingBag className="h-6 w-6" />}
                                    title="Browse Products"
                                    desc="Explore available products, add items to your cart, and checkout fast."
                                    href="/customer/products"
                                    cta="Browse Products"
                                    chips={[
                                        { icon: <Sparkles className="h-3.5 w-3.5" />, text: "New arrivals" },
                                        { icon: <Package className="h-3.5 w-3.5" />, text: "In-stock items" },
                                    ]}
                                />
                            </motion.div>
                        )}
                    </div>

                    {/* Footer hint */}
                    <motion.div variants={fadeUp} className="mt-6">
                        <div className="text-xs text-white/55">
                            Tip: Use <span className="text-white/75">My Orders</span> to track deliveries and see invoices.
                        </div>
                    </motion.div>
                </motion.div>
            </div>
        </ProtectedRoute>
    );
}