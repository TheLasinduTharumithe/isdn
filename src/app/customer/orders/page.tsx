// src/app/customer/orders/page.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import { motion, AnimatePresence } from "framer-motion";
import {
    Search,
    RefreshCw,
    ShoppingBag,
    Receipt,
    ArrowRight,
    X,
    AlertTriangle,
    Package,
    Truck,
    CheckCircle2,
    Ban,
    Clock,
} from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";
import { auth } from "@/lib/firebase";
import { listOrdersByCustomer } from "@/services/orders.service";
import type { Order } from "@/types";

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function money(n: number) {
    return `LKR ${Number(n || 0).toFixed(2)}`;
}

function formatDateLike(v: any) {
    try {
        const d =
            v?.toDate?.() ??
            (typeof v === "number" ? new Date(v) : v instanceof Date ? v : null);
        if (!d) return "—";
        return new Intl.DateTimeFormat(undefined, {
            year: "numeric",
            month: "short",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
        }).format(d);
    } catch {
        return "—";
    }
}

function normalizeStatus(s: any) {
    return String(s || "").toUpperCase();
}

function statusMeta(status: string) {
    const s = normalizeStatus(status);

    if (s === "DELIVERED")
        return {
            label: "DELIVERED",
            chip: "border-emerald-500/25 bg-emerald-500/10 text-emerald-50",
            icon: <CheckCircle2 className="h-3.5 w-3.5" />,
        };
    if (s === "CANCELLED")
        return {
            label: "CANCELLED",
            chip: "border-red-500/25 bg-red-500/10 text-red-50",
            icon: <Ban className="h-3.5 w-3.5" />,
        };
    if (s === "OUT_FOR_DELIVERY")
        return {
            label: "OUT_FOR_DELIVERY",
            chip: "border-sky-500/25 bg-sky-500/10 text-sky-50",
            icon: <Truck className="h-3.5 w-3.5" />,
        };
    if (s === "PACKED")
        return {
            label: "PACKED",
            chip: "border-indigo-500/25 bg-indigo-500/10 text-indigo-50",
            icon: <Package className="h-3.5 w-3.5" />,
        };
    if (s === "APPROVED")
        return {
            label: "APPROVED",
            chip: "border-amber-500/25 bg-amber-500/10 text-amber-50",
            icon: <Clock className="h-3.5 w-3.5" />,
        };

    return {
        label: s || "—",
        chip: "border-white/10 bg-white/[0.04] text-white/80",
        icon: <Receipt className="h-3.5 w-3.5" />,
    };
}

function GlassCard({
                       className,
                       children,
                   }: {
    className?: string;
    children: React.ReactNode;
}) {
    return (
        <div
            className={cx(
                "relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06] backdrop-blur-xl",
                "shadow-[0_20px_80px_-40px_rgba(0,0,0,0.8)] ring-1 ring-white/5",
                className
            )}
        >
            <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-cyan-500/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-28 -left-28 h-72 w-72 rounded-full bg-indigo-500/10 blur-3xl" />
            {children}
        </div>
    );
}

const fadeUp = {
    hidden: { opacity: 0, y: 14, filter: "blur(6px)" },
    show: { opacity: 1, y: 0, filter: "blur(0px)" },
};

const stagger = {
    hidden: {},
    show: { transition: { staggerChildren: 0.08, delayChildren: 0.03 } },
};

function SkeletonRow() {
    return (
        <GlassCard className="p-5">
            <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                    <div className="h-4 w-40 animate-pulse rounded bg-white/10" />
                    <div className="mt-3 h-4 w-64 max-w-full animate-pulse rounded bg-white/10" />
                </div>
                <div className="h-7 w-24 animate-pulse rounded-full bg-white/10" />
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
                <div className="h-4 w-24 animate-pulse rounded bg-white/10" />
                <div className="h-4 w-28 animate-pulse rounded bg-white/10" />
                <div className="h-4 w-20 animate-pulse rounded bg-white/10 sm:justify-self-end" />
            </div>
        </GlassCard>
    );
}

function Banner({
                    tone,
                    title,
                    message,
                    action,
                }: {
    tone: "error" | "info";
    title: string;
    message?: string;
    action?: React.ReactNode;
}) {
    const styles =
        tone === "error"
            ? "border-red-500/20 bg-red-500/10 text-red-50"
            : "border-white/10 bg-white/[0.03] text-white/80";

    const titleColor = tone === "error" ? "text-red-50" : "text-white/90";
    const messageColor = tone === "error" ? "text-red-100/80" : "text-white/60";

    return (
        <motion.div
            variants={fadeUp}
            className={cx(
                "mt-5 rounded-2xl border p-4 shadow-[0_20px_60px_-40px_rgba(0,0,0,0.6)] backdrop-blur",
                styles
            )}
        >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3">
                    {tone === "error" ? (
                        <span className="mt-0.5 inline-flex h-9 w-9 items-center justify-center rounded-xl border border-red-500/20 bg-red-500/10">
              <AlertTriangle className="h-5 w-5" />
            </span>
                    ) : null}
                    <div className="space-y-1">
                        <p className={cx("text-sm font-semibold", titleColor)}>{title}</p>
                        {message ? (
                            <p className={cx("text-sm", messageColor)}>{message}</p>
                        ) : null}
                    </div>
                </div>
                {action ? <div className="shrink-0">{action}</div> : null}
            </div>
        </motion.div>
    );
}

function StatChip({
                      icon,
                      label,
                      value,
                  }: {
    icon: React.ReactNode;
    label: string;
    value: React.ReactNode;
}) {
    return (
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs text-white/70">
            <span className="text-white/70">{icon}</span>
            <span>{label}:</span>
            <span className="font-semibold text-white/90">{value}</span>
        </div>
    );
}

export default function CustomerOrdersPage() {
    const [uid, setUid] = React.useState<string | null>(null);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState<string | null>(null);
    const [orders, setOrders] = React.useState<Order[]>([]);

    // UI
    const [q, setQ] = React.useState("");

    React.useEffect(() => {
        const unsub = onAuthStateChanged(auth, (u) => {
            setUid(u?.uid ?? null);
        });
        return () => unsub();
    }, []);

    const load = React.useCallback(async (id: string) => {
        setLoading(true);
        setError(null);
        try {
            const list = await listOrdersByCustomer(id);
            setOrders(list);
        } catch (e: any) {
            setError(e?.message ?? "Failed to load orders.");
        } finally {
            setLoading(false);
        }
    }, []);

    React.useEffect(() => {
        if (!uid) return;
        let mounted = true;

        (async () => {
            setLoading(true);
            setError(null);
            try {
                const list = await listOrdersByCustomer(uid);
                if (mounted) setOrders(list);
            } catch (e: any) {
                if (mounted) setError(e?.message ?? "Failed to load orders.");
            } finally {
                if (mounted) setLoading(false);
            }
        })();

        return () => {
            mounted = false;
        };
    }, [uid]);

    const filtered = React.useMemo(() => {
        const needle = q.trim().toLowerCase();
        if (!needle) return orders;
        return orders.filter((o) => String(o.id ?? "").toLowerCase().includes(needle));
    }, [orders, q]);

    const clearSearch = () => setQ("");

    const stats = React.useMemo(() => {
        const total = orders.length;
        const delivered = orders.filter((o) => normalizeStatus(o.status) === "DELIVERED")
            .length;
        const inProgress = orders.filter((o) => {
            const s = normalizeStatus(o.status);
            return s !== "DELIVERED" && s !== "CANCELLED";
        }).length;

        const totalSpend = orders.reduce((sum, o) => sum + Number(o.total || 0), 0);

        return { total, delivered, inProgress, totalSpend };
    }, [orders]);

    return (
        <ProtectedRoute allowRoles={["customer"]}>
            <div className="relative">
                {/* Premium background */}
                <div className="pointer-events-none absolute inset-0 -z-10">
                    <div className="absolute inset-0 bg-gradient-to-b from-[#050B18] via-[#050B18] to-black" />
                    <div className="absolute -top-28 left-1/2 h-[28rem] w-[28rem] -translate-x-1/2 rounded-full bg-cyan-500/10 blur-3xl" />
                    <div className="absolute -bottom-32 right-10 h-[26rem] w-[26rem] rounded-full bg-indigo-500/10 blur-3xl" />
                </div>

                <motion.div
                    initial="hidden"
                    animate="show"
                    variants={stagger}
                    className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:px-8"
                >
                    {/* Hero Header */}
                    <motion.div variants={fadeUp}>
                        <GlassCard className="p-6 sm:p-7">
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                                <div className="space-y-2">
                                    <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs text-white/70">
                                        <Receipt className="h-3.5 w-3.5" />
                                        Customer • Orders
                                    </div>

                                    <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                                        My Orders
                                    </h1>
                                    <p className="text-sm text-white/65">
                                        View your order history, totals, and live status updates.
                                    </p>

                                    <div className="mt-3 flex flex-wrap gap-2">
                                        <StatChip
                                            icon={<Receipt className="h-3.5 w-3.5" />}
                                            label="Total"
                                            value={stats.total}
                                        />
                                        <StatChip
                                            icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                                            label="Delivered"
                                            value={stats.delivered}
                                        />
                                        <StatChip
                                            icon={<Truck className="h-3.5 w-3.5" />}
                                            label="In progress"
                                            value={stats.inProgress}
                                        />
                                        <StatChip
                                            icon={<ShoppingBag className="h-3.5 w-3.5" />}
                                            label="Spent"
                                            value={money(stats.totalSpend)}
                                        />
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <Link
                                        href="/customer/products"
                                        className={cx(
                                            "group inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold",
                                            "bg-white/[0.06] text-white/90 hover:bg-white/[0.10]",
                                            "border border-white/10 ring-1 ring-white/5",
                                            "transition motion-reduce:transition-none"
                                        )}
                                    >
                                        <ShoppingBag className="h-4 w-4" />
                                        Continue shopping
                                    </Link>

                                    <button
                                        type="button"
                                        onClick={() => uid && load(uid)}
                                        disabled={loading || !uid}
                                        className={cx(
                                            "group inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold",
                                            "bg-cyan-500/90 text-slate-950 hover:bg-cyan-400",
                                            "border border-white/10 shadow-[0_12px_30px_-18px_rgba(34,211,238,0.9)]",
                                            "transition motion-reduce:transition-none",
                                            (loading || !uid) && "cursor-not-allowed opacity-60 hover:bg-cyan-500/90"
                                        )}
                                    >
                                        <RefreshCw
                                            className={cx("h-4 w-4", loading && "animate-spin")}
                                        />
                                        {loading ? "Refreshing…" : "Refresh"}
                                    </button>
                                </div>
                            </div>
                        </GlassCard>
                    </motion.div>

                    {/* Search Panel */}
                    <motion.div variants={fadeUp} className="mt-6">
                        <GlassCard className="p-5 sm:p-6">
                            <div className="grid gap-3 md:grid-cols-12 md:items-end">
                                <div className="md:col-span-8">
                                    <label className="mb-1.5 block text-xs font-medium text-white/70">
                                        Search by Order ID
                                    </label>

                                    <div className="relative">
                                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
                                        <input
                                            value={q}
                                            onChange={(e) => setQ(e.target.value)}
                                            placeholder="e.g. RNuMuJkza9bkpSnxzHoU"
                                            className={cx(
                                                "w-full rounded-2xl border bg-white/[0.05] px-10 py-2.5 text-sm text-white/90",
                                                "border-white/10 placeholder:text-white/35",
                                                "outline-none transition-colors motion-reduce:transition-none",
                                                "focus:border-white/20 focus:bg-white/[0.08]"
                                            )}
                                        />

                                        <AnimatePresence>
                                            {q ? (
                                                <motion.button
                                                    initial={{ opacity: 0, scale: 0.9 }}
                                                    animate={{ opacity: 1, scale: 1 }}
                                                    exit={{ opacity: 0, scale: 0.9 }}
                                                    type="button"
                                                    onClick={clearSearch}
                                                    className={cx(
                                                        "absolute right-2 top-1/2 -translate-y-1/2",
                                                        "inline-flex h-9 w-9 items-center justify-center rounded-xl",
                                                        "border border-white/10 bg-white/[0.06] text-white/80 hover:bg-white/[0.10]",
                                                        "transition motion-reduce:transition-none"
                                                    )}
                                                    aria-label="Clear search"
                                                >
                                                    <X className="h-4 w-4" />
                                                </motion.button>
                                            ) : null}
                                        </AnimatePresence>
                                    </div>

                                    <p className="mt-1.5 text-xs text-white/45">
                                        Client-side filter • Matches order id only.
                                    </p>
                                </div>

                                <div className="md:col-span-4">
                                    <button
                                        type="button"
                                        onClick={clearSearch}
                                        disabled={!q}
                                        className={cx(
                                            "w-full rounded-2xl border px-4 py-2.5 text-sm font-semibold",
                                            "border-white/10 bg-white/[0.06] text-white/90 hover:bg-white/[0.10]",
                                            "transition motion-reduce:transition-none",
                                            !q && "cursor-not-allowed opacity-60 hover:bg-white/[0.06]"
                                        )}
                                    >
                                        Clear search
                                    </button>
                                </div>
                            </div>

                            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-white/50">
                <span>
                  Showing{" "}
                    <span className="font-medium text-white/80">
                    {filtered.length}
                  </span>{" "}
                    {filtered.length === 1 ? "order" : "orders"}
                    {orders.length ? (
                        <>
                            {" "}
                            (out of{" "}
                            <span className="font-medium text-white/80">
                        {orders.length}
                      </span>
                            )
                        </>
                    ) : null}
                </span>
                                <span className="hidden sm:inline">
                  Click an order to view details.
                </span>
                            </div>
                        </GlassCard>
                    </motion.div>

                    {/* Error */}
                    <AnimatePresence>
                        {error ? (
                            <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: 10 }}
                            >
                                <Banner
                                    tone="error"
                                    title="Couldn’t load orders"
                                    message={error}
                                    action={
                                        <button
                                            type="button"
                                            onClick={() => uid && load(uid)}
                                            className={cx(
                                                "inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-2 text-sm font-semibold",
                                                "border-red-500/30 bg-red-500/10 text-red-50 hover:bg-red-500/20",
                                                "transition motion-reduce:transition-none"
                                            )}
                                        >
                                            <RefreshCw className="h-4 w-4" />
                                            Retry
                                        </button>
                                    }
                                />
                            </motion.div>
                        ) : null}
                    </AnimatePresence>

                    {/* Loading */}
                    {loading ? (
                        <motion.div variants={fadeUp} className="mt-6 grid gap-4">
                            {Array.from({ length: 6 }).map((_, i) => (
                                <SkeletonRow key={i} />
                            ))}
                        </motion.div>
                    ) : null}

                    {/* Empty */}
                    {!loading && !error && orders.length === 0 ? (
                        <motion.div variants={fadeUp} className="mt-6">
                            <GlassCard className="p-10 text-center">
                                <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-white/[0.06] text-cyan-200">
                                    <Receipt className="h-7 w-7" />
                                </div>
                                <p className="mt-4 text-base font-semibold text-white/90">
                                    You have no orders yet.
                                </p>
                                <p className="mt-2 text-sm text-white/60">
                                    Browse products and place your first order.
                                </p>
                                <Link
                                    href="/customer/products"
                                    className={cx(
                                        "mt-6 inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold",
                                        "bg-cyan-500/90 text-slate-950 hover:bg-cyan-400",
                                        "border border-white/10 shadow-[0_12px_30px_-18px_rgba(34,211,238,0.9)]",
                                        "transition motion-reduce:transition-none"
                                    )}
                                >
                                    <ShoppingBag className="h-4 w-4" />
                                    Browse products
                                    <ArrowRight className="h-4 w-4" />
                                </Link>
                            </GlassCard>
                        </motion.div>
                    ) : null}

                    {/* Empty filtered */}
                    {!loading && !error && orders.length > 0 && filtered.length === 0 ? (
                        <motion.div variants={fadeUp} className="mt-6">
                            <GlassCard className="p-10 text-center">
                                <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-white/[0.06] text-white/80">
                                    <Search className="h-7 w-7" />
                                </div>
                                <p className="mt-4 text-base font-semibold text-white/90">
                                    No matching orders.
                                </p>
                                <p className="mt-2 text-sm text-white/60">
                                    Try a different order id or clear the search.
                                </p>
                                <button
                                    type="button"
                                    onClick={clearSearch}
                                    className={cx(
                                        "mt-6 inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold",
                                        "border-white/10 bg-white/[0.06] text-white/90 hover:bg-white/[0.10]",
                                        "transition motion-reduce:transition-none"
                                    )}
                                >
                                    <X className="h-4 w-4" />
                                    Clear search
                                </button>
                            </GlassCard>
                        </motion.div>
                    ) : null}

                    {/* Table */}
                    {!loading && !error && filtered.length > 0 ? (
                        <motion.div variants={fadeUp} className="mt-6">
                            <GlassCard className="overflow-hidden">
                                <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
                                    <div className="min-w-0">
                                        <h2 className="truncate text-base font-semibold text-white/90">
                                            Orders
                                        </h2>
                                        <p className="mt-1 text-sm text-white/55">
                                            Latest orders appear first.
                                        </p>
                                    </div>
                                </div>

                                <div className="overflow-x-auto">
                                    <table className="min-w-[820px] w-full text-sm">
                                        <thead className="sticky top-0 z-10 bg-[#0b1020]/70 backdrop-blur">
                                        <tr className="text-left text-white/60">
                                            <th className="px-5 py-3 font-medium">Order</th>
                                            <th className="px-5 py-3 font-medium">Created</th>
                                            <th className="px-5 py-3 font-medium">Status</th>
                                            <th className="px-5 py-3 font-medium text-right">
                                                Total
                                            </th>
                                            <th className="px-5 py-3 font-medium text-right">
                                                Action
                                            </th>
                                        </tr>
                                        </thead>

                                        <tbody className="divide-y divide-white/10">
                                        {filtered.map((o, idx) => {
                                            const meta = statusMeta(String(o.status));
                                            return (
                                                <motion.tr
                                                    key={o.id}
                                                    initial={{ opacity: 0, y: 8 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    transition={{ delay: Math.min(idx * 0.02, 0.25) }}
                                                    className={cx(
                                                        "transition-colors motion-reduce:transition-none",
                                                        "hover:bg-white/[0.05]"
                                                    )}
                                                >
                                                    <td className="px-5 py-4">
                                                        <div className="min-w-0">
                                                            <p className="font-semibold text-white/90">
                                                                #{String(o.id).slice(0, 10)}…
                                                            </p>
                                                            <p className="mt-1 font-mono text-[11px] text-white/45">
                                                                {o.id}
                                                            </p>
                                                        </div>
                                                    </td>

                                                    <td className="px-5 py-4 text-white/75">
                                                        {formatDateLike((o as any)?.createdAt)}
                                                    </td>

                                                    <td className="px-5 py-4">
                              <span
                                  className={cx(
                                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
                                      meta.chip
                                  )}
                              >
                                {meta.icon}
                                  {meta.label}
                              </span>
                                                    </td>

                                                    <td className="px-5 py-4 text-right font-semibold text-white/90">
                                                        {money(o.total)}
                                                    </td>

                                                    <td className="px-5 py-4 text-right">
                                                        <Link
                                                            href={`/customer/orders/${o.id}`}
                                                            className={cx(
                                                                "group inline-flex items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-sm font-semibold",
                                                                "border-white/10 bg-white/[0.06] text-white/90 hover:bg-white/[0.10]",
                                                                "transition motion-reduce:transition-none"
                                                            )}
                                                        >
                                                            View
                                                            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                                                        </Link>
                                                    </td>
                                                </motion.tr>
                                            );
                                        })}
                                        </tbody>
                                    </table>
                                </div>

                                <div className="border-t border-white/10 px-5 py-4 text-xs text-white/45">
                                    Tip: On mobile, scroll horizontally to see all columns.
                                </div>
                            </GlassCard>
                        </motion.div>
                    ) : null}
                </motion.div>
            </div>
        </ProtectedRoute>
    );
}