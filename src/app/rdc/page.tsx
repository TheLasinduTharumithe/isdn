// src/app/rdc/page.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
    Boxes,
    ClipboardList,
    ArrowLeftRight,
    ShieldCheck,
    Sparkles,
    ChevronRight,
    Activity,
} from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

const container = {
    hidden: { opacity: 0, y: 10 },
    show: {
        opacity: 1,
        y: 0,
        transition: { when: "beforeChildren", staggerChildren: 0.08, duration: 0.45 },
    },
};

const item = {
    hidden: { opacity: 0, y: 14 },
    show: { opacity: 1, y: 0, transition: { duration: 0.45 } },
};

type CardTone = "cyan" | "violet" | "amber";

function toneClasses(tone: CardTone) {
    switch (tone) {
        case "cyan":
            return {
                ring: "ring-cyan-300/40",
                glow: "from-cyan-400/18 via-cyan-300/8 to-transparent",
                icon: "text-cyan-200",
                chip: "bg-cyan-400/10 text-cyan-100 ring-cyan-300/30",
                btn: "bg-cyan-400/15 hover:bg-cyan-400/22 ring-cyan-300/40",
            };
        case "violet":
            return {
                ring: "ring-violet-300/35",
                glow: "from-violet-400/18 via-violet-300/8 to-transparent",
                icon: "text-violet-200",
                chip: "bg-violet-400/10 text-violet-100 ring-violet-300/30",
                btn: "bg-violet-400/14 hover:bg-violet-400/20 ring-violet-300/40",
            };
        case "amber":
            return {
                ring: "ring-amber-300/35",
                glow: "from-amber-400/16 via-amber-300/8 to-transparent",
                icon: "text-amber-200",
                chip: "bg-amber-400/10 text-amber-100 ring-amber-300/30",
                btn: "bg-amber-400/12 hover:bg-amber-400/18 ring-amber-300/40",
            };
    }
}

function ActionCard({
                        tone,
                        title,
                        desc,
                        href,
                        Icon,
                        badge,
                    }: {
    tone: CardTone;
    title: string;
    desc: string;
    href: string;
    Icon: React.ComponentType<{ className?: string }>;
    badge: string;
}) {
    const t = toneClasses(tone);

    return (
        <motion.div
            variants={item}
            whileHover={{ y: -4 }}
            whileTap={{ scale: 0.99 }}
            className={cx(
                "group relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06] p-6 shadow-[0_18px_60px_-30px_rgba(0,0,0,0.65)] backdrop-blur-xl",
                "ring-1",
                t.ring
            )}
        >
            {/* soft glow */}
            <div
                aria-hidden
                className={cx(
                    "pointer-events-none absolute -left-16 -top-16 h-64 w-64 rounded-full bg-gradient-to-br blur-3xl",
                    t.glow
                )}
            />
            <div
                aria-hidden
                className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                style={{
                    background:
                        "radial-gradient(650px circle at var(--x,50%) var(--y,50%), rgba(255,255,255,0.10), transparent 55%)",
                }}
            />

            <div className="relative flex items-start gap-4">
                <div
                    className={cx(
                        "grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/5 shadow-sm",
                        "transition-transform duration-300 group-hover:scale-[1.03]"
                    )}
                >
                    <Icon className={cx("h-6 w-6", t.icon)} />
                </div>

                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                        <h2 className="truncate text-lg font-semibold text-white">{title}</h2>
                        <span
                            className={cx(
                                "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1",
                                t.chip
                            )}
                        >
              <Sparkles className="h-3.5 w-3.5" />
                            {badge}
            </span>
                    </div>

                    <p className="mt-2 text-sm leading-relaxed text-white/70">{desc}</p>

                    <div className="mt-5 flex items-center justify-between">
                        <Link
                            href={href}
                            className={cx(
                                "inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-semibold text-white ring-1 transition",
                                "shadow-[0_10px_30px_-18px_rgba(0,0,0,0.6)]",
                                t.btn
                            )}
                        >
                            Open <ChevronRight className="h-4 w-4" />
                        </Link>

                        <div className="flex items-center gap-2 text-xs text-white/55">
                            <Activity className="h-4 w-4" />
                            Ready
                        </div>
                    </div>
                </div>
            </div>
        </motion.div>
    );
}

export default function RdcDashboardPage() {
    const reduce = useReducedMotion();

    const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        // premium hover spotlight (no extra component)
        const el = e.currentTarget;
        const r = el.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width) * 100;
        const y = ((e.clientY - r.top) / r.height) * 100;
        el.style.setProperty("--x", `${x}%`);
        el.style.setProperty("--y", `${y}%`);
    };

    return (
        <ProtectedRoute allowRoles={["rdc"]}>
            <div
                onPointerMove={onPointerMove}
                className="relative min-h-[calc(100vh-80px)]"
            >
                {/* background */}
                <div aria-hidden className="pointer-events-none absolute inset-0">
                    <div className="absolute -top-40 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-gradient-to-r from-cyan-500/20 via-violet-500/20 to-amber-500/20 blur-3xl" />
                    <div className="absolute inset-0 bg-[radial-gradient(900px_circle_at_25%_15%,rgba(34,211,238,0.12),transparent_55%),radial-gradient(800px_circle_at_75%_25%,rgba(167,139,250,0.12),transparent_55%),radial-gradient(700px_circle_at_60%_85%,rgba(251,191,36,0.10),transparent_55%)]" />
                    <div className="absolute inset-0 opacity-[0.12] [background-image:radial-gradient(rgba(255,255,255,0.9)_1px,transparent_1px)] [background-size:18px_18px]" />
                </div>

                <motion.div
                    variants={container}
                    initial={reduce ? "show" : "hidden"}
                    animate="show"
                    className="relative mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8"
                >
                    {/* header */}
                    <motion.div variants={item} className="flex flex-col gap-4">
                        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-xs text-white/70 backdrop-blur">
                            <ShieldCheck className="h-4 w-4 text-cyan-200" />
                            RDC Console • Secure Operations
                        </div>

                        <div className="flex flex-col gap-2">
                            <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                                RDC Dashboard
                            </h1>
                            <p className="max-w-2xl text-sm leading-relaxed text-white/70">
                                Manage orders, inventory, and stock transfers for your distribution centre with
                                a premium, streamlined workflow.
                            </p>
                        </div>
                    </motion.div>

                    {/* cards */}
                    <motion.div
                        variants={item}
                        className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
                    >
                        <ActionCard
                            tone="cyan"
                            title="Orders"
                            desc="Review incoming orders, approve, pack, and trigger delivery workflow with clean status visibility."
                            href="/rdc/orders"
                            Icon={ClipboardList}
                            badge="Workflow"
                        />

                        <ActionCard
                            tone="violet"
                            title="Inventory"
                            desc="Audit stock, upsert quantities, and prevent packing failures with accurate productId mapping."
                            href="/rdc/inventory"
                            Icon={Boxes}
                            badge="Stock"
                        />

                        <ActionCard
                            tone="amber"
                            title="Transfers"
                            desc="Move stock between distribution centres with traceable, controlled operations and clear confirmations."
                            href="/rdc/transfers"
                            Icon={ArrowLeftRight}
                            badge="Secure"
                        />
                    </motion.div>

                    {/* footer hint */}
                    <motion.div
                        variants={item}
                        className="mt-8 rounded-3xl border border-white/10 bg-white/[0.05] p-5 text-sm text-white/70 backdrop-blur"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                                <Sparkles className="h-4 w-4 text-white/70" />
                                Tip: Keep inventory docs aligned to <span className="font-semibold text-white">rdcId_productId</span>{" "}
                                to avoid “Insufficient stock” errors.
                            </div>
                            <div className="text-xs text-white/55">
                                ISDN • RDC role protected
                            </div>
                        </div>
                    </motion.div>
                </motion.div>
            </div>
        </ProtectedRoute>
    );
}