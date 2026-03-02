// src/app/customer/orders/[id]/page.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";

import { motion, AnimatePresence } from "framer-motion";
import {
    ArrowLeft,
    BadgeCheck,
    Box,
    ChevronRight,
    ClipboardList,
    CreditCard,
    Eye,
    Loader2,
    MapPin,
    PackageCheck,
    Receipt,
    RefreshCw,
    ShieldCheck,
    Sparkles,
    Truck,
    XCircle,
} from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";
import InvoiceCard from "@/components/InvoiceCard";

import { auth } from "@/lib/firebase";
import { getOrderById } from "@/services/orders.service";
import { getPaymentByOrder } from "@/services/payments.service";

import type { Order } from "@/types";
import type { Payment as PaymentRecord } from "@/services/payments.service";

/* ---------------- Helpers ---------------- */

function money(n: number) {
    return `LKR ${Number(n || 0).toFixed(2)}`;
}

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

/** Next.js params can be string | string[] | undefined */
function normalizeParam(v: unknown) {
    if (Array.isArray(v)) return String(v[0] ?? "").trim();
    return String(v ?? "").trim();
}

function isPermissionDenied(err: any) {
    const msg = String(err?.message ?? "");
    const code = String(err?.code ?? "");
    return code === "permission-denied" || /missing or insufficient permissions/i.test(msg);
}

function titleCaseStatus(s?: string) {
    const v = String(s ?? "").toUpperCase();
    const label = v
        .replaceAll("_", " ")
        .toLowerCase()
        .replace(/(^\w|\s\w)/g, (m) => m.toUpperCase());
    return label || "Unknown";
}

/* ---------------- Motion ---------------- */

const fadeUp = {
    hidden: { opacity: 0, y: 14, filter: "blur(8px)" },
    show: { opacity: 1, y: 0, filter: "blur(0px)" },
};

const stagger = {
    hidden: {},
    show: { transition: { staggerChildren: 0.08, delayChildren: 0.02 } },
};

/* ---------------- UI Primitives (inline) ---------------- */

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
                "shadow-[0_22px_90px_-52px_rgba(0,0,0,0.85)] ring-1 ring-white/5",
                className
            )}
        >
            <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-cyan-500/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-28 -left-28 h-72 w-72 rounded-full bg-indigo-500/10 blur-3xl" />
            {children}
        </div>
    );
}

function SkeletonPanel() {
    return (
        <GlassCard className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-2">
                    <div className="h-4 w-32 animate-pulse rounded bg-white/10" />
                    <div className="h-6 w-60 animate-pulse rounded bg-white/10" />
                </div>
                <div className="space-y-2 text-right">
                    <div className="h-4 w-20 animate-pulse rounded bg-white/10" />
                    <div className="h-7 w-28 animate-pulse rounded bg-white/10" />
                </div>
            </div>

            <div className="mt-6 grid gap-3">
                <div className="h-11 w-full animate-pulse rounded-2xl bg-white/10" />
                <div className="h-11 w-2/3 animate-pulse rounded-2xl bg-white/10" />
            </div>

            <div className="relative mt-6 h-1 w-full overflow-hidden rounded-full bg-white/10">
                <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.6s_infinite] bg-gradient-to-r from-transparent via-white/12 to-transparent" />
            </div>

            <style>{`
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
      `}</style>
        </GlassCard>
    );
}

function Banner({
                    tone,
                    title,
                    message,
                    action,
                }: {
    tone: "error" | "info" | "success";
    title: string;
    message?: string;
    action?: React.ReactNode;
}) {
    const styles =
        tone === "success"
            ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-50"
            : tone === "error"
                ? "border-red-500/20 bg-red-500/10 text-red-50"
                : "border-white/10 bg-white/[0.06] text-white/80";

    const Icon = tone === "success" ? BadgeCheck : tone === "error" ? XCircle : Sparkles;

    return (
        <motion.div variants={fadeUp}>
            <GlassCard className={cx("mt-5 p-5", styles)}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-3">
                        <div className="grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-white/[0.06]">
                            <Icon className="h-5 w-5" />
                        </div>
                        <div className="space-y-1">
                            <p className="text-sm font-semibold">{title}</p>
                            {message ? <p className="text-sm opacity-80">{message}</p> : null}
                        </div>
                    </div>
                    {action ? <div className="shrink-0">{action}</div> : null}
                </div>
            </GlassCard>
        </motion.div>
    );
}

function StatusPill({ status }: { status?: string }) {
    const s = String(status ?? "").toUpperCase();

    const tone =
        s === "DELIVERED"
            ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-100"
            : s === "CANCELLED"
                ? "border-red-500/20 bg-red-500/10 text-red-100"
                : s === "OUT_FOR_DELIVERY"
                    ? "border-sky-500/20 bg-sky-500/10 text-sky-100"
                    : s === "PACKED" || s === "APPROVED"
                        ? "border-white/15 bg-white/[0.06] text-white/85"
                        : "border-white/10 bg-white/[0.03] text-white/70";

    return (
        <span className={cx("inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-semibold", tone)}>
      {titleCaseStatus(status)}
    </span>
    );
}

function Stepper({ status }: { status?: string }) {
    const s = String(status ?? "").toUpperCase();

    const steps = [
        { key: "PLACED", label: "Placed", icon: ClipboardList },
        { key: "APPROVED", label: "Approved", icon: ShieldCheck },
        { key: "PACKED", label: "Packed", icon: Box },
        { key: "OUT_FOR_DELIVERY", label: "Out for delivery", icon: Truck },
        { key: "DELIVERED", label: "Delivered", icon: PackageCheck },
    ];

    // cancel overrides
    const cancelled = s === "CANCELLED";
    const orderIndex = (k: string) => steps.findIndex((x) => x.key === k);
    const currentIdx = cancelled ? -1 : Math.max(0, orderIndex(s));

    return (
        <div className="mt-5 rounded-3xl border border-white/10 bg-black/20 p-5 backdrop-blur">
            <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-white/55">Progress</p>
                {cancelled ? (
                    <span className="inline-flex items-center gap-2 rounded-full border border-red-500/25 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-100">
            <XCircle className="h-3.5 w-3.5" />
            Cancelled
          </span>
                ) : (
                    <span className="text-xs text-white/55">{titleCaseStatus(status)}</span>
                )}
            </div>

            <div className="mt-4 grid gap-3">
                {steps.map((st, idx) => {
                    const Icon = st.icon;
                    const done = !cancelled && idx < currentIdx;
                    const active = !cancelled && idx === currentIdx;
                    return (
                        <div key={st.key} className="flex items-center gap-3">
                            <div
                                className={cx(
                                    "grid h-10 w-10 place-items-center rounded-2xl border",
                                    active
                                        ? "border-cyan-500/25 bg-cyan-500/10 text-cyan-100"
                                        : done
                                            ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-100"
                                            : "border-white/10 bg-white/[0.05] text-white/70"
                                )}
                            >
                                <Icon className="h-5 w-5" />
                            </div>

                            <div className="min-w-0 flex-1">
                                <p className={cx("text-sm font-semibold", active ? "text-white" : "text-white/85")}>
                                    {st.label}
                                </p>
                                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/10">
                                    <div
                                        className={cx(
                                            "h-full rounded-full transition-all duration-500",
                                            active
                                                ? "w-2/3 bg-cyan-400/70"
                                                : done
                                                    ? "w-full bg-emerald-400/60"
                                                    : "w-0 bg-white/10"
                                        )}
                                    />
                                </div>
                            </div>

                            {done ? <BadgeCheck className="h-5 w-5 text-emerald-200" /> : active ? <Sparkles className="h-5 w-5 text-cyan-200" /> : null}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

/* ---------------- Page ---------------- */

export default function CustomerOrderDetailsPage() {
    const params = useParams();
    const router = useRouter();

    const orderId = React.useMemo(() => normalizeParam((params as any)?.id), [params]);

    const [uid, setUid] = React.useState<string | null>(null);
    const [authLoading, setAuthLoading] = React.useState(true);

    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState<string | null>(null);

    const [order, setOrder] = React.useState<Order | null>(null);
    const [payment, setPayment] = React.useState<PaymentRecord | null>(null);

    React.useEffect(() => {
        const unsub = onAuthStateChanged(auth, (u) => {
            setUid(u?.uid ?? null);
            setAuthLoading(false);
        });
        return () => unsub();
    }, []);

    const load = React.useCallback(
        async (currentUid: string | null) => {
            setError(null);

            if (!orderId) {
                setOrder(null);
                setPayment(null);
                setLoading(false);
                setError("Invalid order link (missing order id).");
                return;
            }

            if (!currentUid) {
                setOrder(null);
                setPayment(null);
                setLoading(false);
                setError("You must be logged in to view this order.");
                return;
            }

            setLoading(true);

            try {
                const o = await getOrderById(orderId);

                if (!o) {
                    setOrder(null);
                    setPayment(null);
                    setError("Order not found.");
                    return;
                }

                // Extra safety (rules should enforce this, but keep UX clean)
                if (String(o.customerId) !== String(currentUid)) {
                    setOrder(null);
                    setPayment(null);
                    setError("You don’t have permission to view this order.");
                    return;
                }

                const pay = await getPaymentByOrder(orderId);

                setOrder(o);
                setPayment(pay);
            } catch (e: any) {
                if (isPermissionDenied(e)) {
                    setError(
                        "Missing or insufficient permissions. Make sure you are logged in with the same customer account that created this order."
                    );
                } else {
                    setError(String(e?.message ?? "Failed to load order."));
                }
                setOrder(null);
                setPayment(null);
            } finally {
                setLoading(false);
            }
        },
        [orderId]
    );

    React.useEffect(() => {
        if (authLoading) return;
        void load(uid);
    }, [authLoading, uid, load]);

    const hasPaid = payment?.status === "PAID";

    return (
        <ProtectedRoute allowRoles={["customer"]}>
            <div className="relative">
                {/* Premium background */}
                <div className="pointer-events-none absolute inset-0 -z-10">
                    <div className="absolute inset-0 bg-gradient-to-b from-[#050B18] via-[#050B18] to-black" />
                    <div className="absolute -top-28 left-1/2 h-[30rem] w-[30rem] -translate-x-1/2 rounded-full bg-cyan-500/10 blur-3xl" />
                    <div className="absolute -bottom-32 right-10 h-[26rem] w-[26rem] rounded-full bg-indigo-500/10 blur-3xl" />
                </div>

                <motion.div
                    initial="hidden"
                    animate="show"
                    variants={stagger}
                    className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:px-8"
                >
                    {/* Header */}
                    <motion.div variants={fadeUp} className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                        <div className="space-y-2">
                            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs text-white/70">
                                <Sparkles className="h-3.5 w-3.5" />
                                Customer • Order Details
                            </div>
                            <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">Order Details</h1>
                            <p className="text-sm text-white/60">View items, payment, and delivery progress.</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <Link
                                href="/customer/orders"
                                className={cx(
                                    "inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold",
                                    "border-white/10 bg-white/[0.06] text-white/90 hover:bg-white/[0.10]",
                                    "transition motion-reduce:transition-none"
                                )}
                            >
                                <ArrowLeft className="h-4 w-4" />
                                Back
                            </Link>

                            <button
                                type="button"
                                onClick={() => load(uid)}
                                className={cx(
                                    "inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold",
                                    "border-white/10 bg-white/[0.04] text-white/85 hover:bg-white/[0.08]",
                                    "transition motion-reduce:transition-none"
                                )}
                            >
                                <RefreshCw className="h-4 w-4" />
                                Refresh
                            </button>
                        </div>
                    </motion.div>

                    {/* Error Banner */}
                    <AnimatePresence>
                        {error ? (
                            <Banner
                                tone="error"
                                title="Couldn’t load this order"
                                message={error}
                                action={
                                    <button
                                        type="button"
                                        onClick={() => load(uid)}
                                        className={cx(
                                            "inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-sm font-semibold",
                                            "border-red-500/30 bg-red-500/10 text-red-50 hover:bg-red-500/20",
                                            "transition motion-reduce:transition-none"
                                        )}
                                    >
                                        <RefreshCw className="h-4 w-4" />
                                        Retry
                                    </button>
                                }
                            />
                        ) : null}
                    </AnimatePresence>

                    {/* Content */}
                    {authLoading || loading ? (
                        <motion.div variants={fadeUp} className="mt-6 grid gap-4 lg:grid-cols-5">
                            <div className="lg:col-span-3">
                                <SkeletonPanel />
                            </div>
                            <div className="lg:col-span-2">
                                <SkeletonPanel />
                            </div>
                        </motion.div>
                    ) : !order ? (
                        <motion.div variants={fadeUp} className="mt-6">
                            <GlassCard className="p-10 text-center">
                                <div className="mx-auto grid h-14 w-14 place-items-center rounded-3xl border border-white/10 bg-white/[0.06] text-white/85">
                                    <Receipt className="h-6 w-6" />
                                </div>
                                <p className="mt-4 font-semibold text-white/90">Order not available.</p>
                                <p className="mt-2 text-sm text-white/60">
                                    The order may have been removed, the link is invalid, or you don’t have access.
                                </p>

                                <div className="mt-6 flex flex-col items-center justify-center gap-2 sm:flex-row">
                                    <Link
                                        href="/customer/orders"
                                        className={cx(
                                            "inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold",
                                            "border-white/10 bg-white/[0.06] text-white/90 hover:bg-white/[0.10]",
                                            "transition motion-reduce:transition-none"
                                        )}
                                    >
                                        View all orders <ChevronRight className="h-4 w-4" />
                                    </Link>

                                    {uid ? (
                                        <button
                                            type="button"
                                            onClick={() => load(uid)}
                                            className={cx(
                                                "inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold",
                                                "border-white/10 bg-white/[0.03] text-white/85 hover:bg-white/[0.08]",
                                                "transition motion-reduce:transition-none"
                                            )}
                                        >
                                            <RefreshCw className="h-4 w-4" />
                                            Try again
                                        </button>
                                    ) : null}
                                </div>
                            </GlassCard>
                        </motion.div>
                    ) : (
                        <div className="mt-6 grid gap-4 lg:grid-cols-5">
                            {/* Summary */}
                            <motion.div variants={fadeUp} className="lg:col-span-3">
                                <GlassCard className="p-6">
                                    <div className="flex flex-wrap items-start justify-between gap-4">
                                        <div className="min-w-0">
                                            <p className="text-xs font-semibold uppercase tracking-wide text-white/50">Order</p>

                                            <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-semibold text-white/85">
                          <Receipt className="h-3.5 w-3.5" />
                          <span className="font-mono">{order.id}</span>
                        </span>

                                                <StatusPill status={order.status} />

                                                {hasPaid ? (
                                                    <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-100">
                            <BadgeCheck className="h-3.5 w-3.5" />
                            Paid
                          </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-semibold text-white/70">
                            <CreditCard className="h-3.5 w-3.5" />
                            Unpaid
                          </span>
                                                )}
                                            </div>

                                            {order.deliveryAddress ? (
                                                <div className="mt-4 flex items-start gap-2 text-sm text-white/70">
                                                    <MapPin className="mt-0.5 h-4 w-4 text-white/55" />
                                                    <div className="min-w-0">
                                                        <span className="font-medium text-white/80">Delivery address: </span>
                                                        <span className="text-white/65 break-words">{order.deliveryAddress}</span>
                                                    </div>
                                                </div>
                                            ) : null}
                                        </div>

                                        <div className="text-right">
                                            <p className="text-xs font-semibold uppercase tracking-wide text-white/50">Total</p>
                                            <p className="mt-1 text-2xl font-semibold text-white">{money(order.total)}</p>
                                            <p className="mt-1 text-xs text-white/45">
                                                {order.items?.length ?? 0} item{(order.items?.length ?? 0) === 1 ? "" : "s"}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Actions */}
                                    <div className="mt-5 flex flex-wrap gap-3">
                                        <Link
                                            href={`/customer/tracking/${order.id}`}
                                            className={cx(
                                                "inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold",
                                                "border-white/10 bg-white/[0.06] text-white/90 hover:bg-white/[0.10]",
                                                "transition motion-reduce:transition-none"
                                            )}
                                        >
                                            <Eye className="h-4 w-4" />
                                            Track delivery
                                        </Link>

                                        {!hasPaid ? (
                                            <Link
                                                href={`/customer/payment/${order.id}`}
                                                className={cx(
                                                    "inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold",
                                                    "bg-cyan-500/90 text-slate-950 hover:bg-cyan-400",
                                                    "border border-white/10 shadow-[0_12px_30px_-18px_rgba(34,211,238,0.9)]",
                                                    "transition motion-reduce:transition-none"
                                                )}
                                            >
                                                <CreditCard className="h-4 w-4" />
                                                Pay now
                                                <ChevronRight className="h-4 w-4" />
                                            </Link>
                                        ) : (
                                            <span className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-2.5 text-sm font-semibold text-emerald-100">
                        <BadgeCheck className="h-4 w-4" />
                        Payment completed
                      </span>
                                        )}
                                    </div>

                                    {/* Stepper */}
                                    <Stepper status={order.status} />

                                    {/* Items */}
                                    <div className="mt-6">
                                        <div className="flex items-center justify-between gap-3">
                                            <h2 className="text-sm font-semibold text-white/90">Items</h2>
                                            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-semibold text-white/75">
                        <PackageCheck className="h-3.5 w-3.5" />
                                                {order.items?.length ?? 0} items
                      </span>
                                        </div>

                                        <div className="mt-3 overflow-hidden rounded-3xl border border-white/10 bg-black/20">
                                            <div className="overflow-x-auto">
                                                <table className="min-w-full text-left text-sm">
                                                    <thead className="sticky top-0 bg-black/40 backdrop-blur">
                                                    <tr className="text-xs font-semibold uppercase tracking-wide text-white/60">
                                                        <th className="px-4 py-3">Item</th>
                                                        <th className="px-4 py-3 text-right">Qty</th>
                                                        <th className="px-4 py-3 text-right">Unit</th>
                                                        <th className="px-4 py-3 text-right">Total</th>
                                                    </tr>
                                                    </thead>

                                                    <tbody className="divide-y divide-white/10">
                                                    {order.items.map((it, idx) => (
                                                        <tr
                                                            key={idx}
                                                            className="text-white/85 hover:bg-white/[0.04] transition-colors motion-reduce:transition-none"
                                                        >
                                                            <td className="px-4 py-3">
                                                                <div className="min-w-[220px]">
                                                                    <p className="font-medium text-white/90">{it.name}</p>
                                                                    {(it as any).productId ? (
                                                                        <p className="mt-0.5 inline-flex items-center gap-2 font-mono text-xs text-white/45">
                                                                            <span className="inline-block h-1.5 w-1.5 rounded-full bg-white/20" />
                                                                            {String((it as any).productId)}
                                                                        </p>
                                                                    ) : null}
                                                                </div>
                                                            </td>
                                                            <td className="px-4 py-3 text-right text-white/75">{Number(it.qty)}</td>
                                                            <td className="px-4 py-3 text-right text-white/75">{money(Number(it.unitPrice))}</td>
                                                            <td className="px-4 py-3 text-right font-semibold text-white">
                                                                {money(Number(it.unitPrice) * Number(it.qty))}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                    </tbody>
                                                </table>
                                            </div>

                                            <div className="flex items-center justify-between border-t border-white/10 px-4 py-3 text-sm">
                                                <span className="text-white/60">Grand total</span>
                                                <span className="font-semibold text-white">{money(order.total)}</span>
                                            </div>
                                        </div>
                                    </div>
                                </GlassCard>
                            </motion.div>

                            {/* Invoice */}
                            <motion.div variants={fadeUp} className="lg:col-span-2">
                                <div className="lg:sticky lg:top-6">
                                    <InvoiceCard order={order} payment={payment as any} />
                                </div>
                            </motion.div>
                        </div>
                    )}
                </motion.div>
            </div>
        </ProtectedRoute>
    );
}