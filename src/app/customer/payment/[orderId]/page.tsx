"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";

import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
    ArrowLeft,
    BadgeCheck,
    Banknote,
    CheckCircle2,
    ChevronDown,
    ChevronRight,
    CreditCard,
    Loader2,
    Receipt,
    RefreshCw,
    ShieldCheck,
    Sparkles,
    Wallet,
    XCircle,
} from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";
import PaymentForm from "@/components/PaymentForm";

import { auth } from "@/lib/firebase";
import { getOrderById, updateOrderStatus } from "@/services/orders.service";
import { createPayment, markPaymentPaid } from "@/services/payments.service";

import type { Order } from "@/types";

/* ---------------- Helpers ---------------- */

function formatMoney(value: number) {
    return `LKR ${Number(value || 0).toFixed(2)}`;
}

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

/** Next.js params can be string | string[] | undefined */
function normalizeParam(v: unknown) {
    if (Array.isArray(v)) return String(v[0] ?? "").trim();
    return String(v ?? "").trim();
}

function isPermissionError(e: any) {
    const code = String(e?.code ?? "");
    const msg = String(e?.message ?? "");
    return code === "permission-denied" || /Missing or insufficient permissions/i.test(msg);
}

/* ---------------- Motion ---------------- */

const fadeUp = {
    hidden: { opacity: 0, y: 14, filter: "blur(6px)" },
    show: { opacity: 1, y: 0, filter: "blur(0px)" },
};

const stagger = {
    hidden: {},
    show: { transition: { staggerChildren: 0.08, delayChildren: 0.03 } },
};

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

function SkeletonCard() {
    return (
        <GlassCard className="p-6">
            <div className="flex items-center justify-between gap-3">
                <div className="h-5 w-44 animate-pulse rounded bg-white/10" />
                <div className="h-7 w-24 animate-pulse rounded-full bg-white/10" />
            </div>

            <div className="mt-5 space-y-3">
                <div className="h-4 w-full animate-pulse rounded bg-white/10" />
                <div className="h-4 w-5/6 animate-pulse rounded bg-white/10" />
                <div className="h-4 w-2/3 animate-pulse rounded bg-white/10" />
            </div>

            <div className="relative mt-6 h-11 w-full overflow-hidden rounded-2xl bg-white/[0.06]">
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
    tone: "error" | "success" | "info";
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

    const Icon = tone === "success" ? CheckCircle2 : tone === "error" ? XCircle : Sparkles;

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

type PayMethod = "CARD" | "CASH" | "BANK_TRANSFER";

function methodMeta(method: PayMethod) {
    if (method === "CARD") return { label: "Credit / Debit Card", short: "Card", icon: CreditCard };
    if (method === "CASH") return { label: "Cash on Delivery", short: "Cash", icon: Banknote };
    return { label: "Bank Transfer", short: "Bank", icon: Wallet };
}

function MethodPill({ method }: { method: PayMethod }) {
    const meta = methodMeta(method);
    const Icon = meta.icon;
    return (
        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-semibold text-white/80">
      <Icon className="h-3.5 w-3.5" />
            {meta.short}
    </span>
    );
}

/* ✅ Inline custom dropdown (no extra components/files) */
function MethodDropdown({
                            value,
                            onChange,
                            disabled,
                        }: {
    value: PayMethod;
    onChange: (m: PayMethod) => void;
    disabled?: boolean;
}) {
    const [open, setOpen] = React.useState(false);
    const btnRef = React.useRef<HTMLButtonElement | null>(null);
    const popRef = React.useRef<HTMLDivElement | null>(null);

    const current = methodMeta(value);

    React.useEffect(() => {
        function onDocMouseDown(e: MouseEvent) {
            if (!open) return;
            const t = e.target as Node;
            if (btnRef.current?.contains(t)) return;
            if (popRef.current?.contains(t)) return;
            setOpen(false);
        }
        function onEsc(e: KeyboardEvent) {
            if (e.key === "Escape") setOpen(false);
        }
        document.addEventListener("mousedown", onDocMouseDown);
        document.addEventListener("keydown", onEsc);
        return () => {
            document.removeEventListener("mousedown", onDocMouseDown);
            document.removeEventListener("keydown", onEsc);
        };
    }, [open]);

    const options: PayMethod[] = ["CARD", "CASH", "BANK_TRANSFER"];

    return (
        <div className="relative">
            <button
                ref={btnRef}
                type="button"
                disabled={disabled}
                onClick={() => setOpen((v) => !v)}
                className={cx(
                    "h-12 w-full rounded-2xl border px-4 text-left text-sm",
                    "border-white/10 bg-white/[0.05] text-white/90",
                    "shadow-[0_18px_60px_-40px_rgba(0,0,0,0.85)] backdrop-blur",
                    "hover:bg-white/[0.08] transition motion-reduce:transition-none",
                    "focus:outline-none focus:border-white/20",
                    disabled && "cursor-not-allowed opacity-60 hover:bg-white/[0.05]"
                )}
                aria-haspopup="listbox"
                aria-expanded={open}
            >
        <span className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <current.icon className="h-4 w-4 text-white/80" />
            <span className="font-medium">{current.label}</span>
          </span>
          <ChevronDown className={cx("h-4 w-4 text-white/60 transition", open && "rotate-180")} />
        </span>
            </button>

            <AnimatePresence>
                {open ? (
                    <motion.div
                        ref={popRef}
                        initial={{ opacity: 0, y: 8, scale: 0.98, filter: "blur(6px)" }}
                        animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
                        exit={{ opacity: 0, y: 8, scale: 0.98, filter: "blur(6px)" }}
                        transition={{ duration: 0.16 }}
                        className={cx(
                            "absolute left-0 right-0 z-[1000] mt-2 overflow-hidden rounded-2xl border",
                            "border-white/10 bg-[#070C18] text-white shadow-[0_28px_90px_-55px_rgba(0,0,0,0.95)]",
                            "backdrop-blur-xl"
                        )}
                        role="listbox"
                    >
                        <div className="p-1">
                            {options.map((m) => {
                                const meta = methodMeta(m);
                                const Icon = meta.icon;
                                const active = m === value;
                                return (
                                    <button
                                        key={m}
                                        type="button"
                                        onClick={() => {
                                            onChange(m);
                                            setOpen(false);
                                        }}
                                        className={cx(
                                            "w-full rounded-xl px-3 py-2.5 text-left text-sm",
                                            "flex items-center gap-2",
                                            "transition motion-reduce:transition-none",
                                            active ? "bg-white/[0.10]" : "hover:bg-white/[0.07]"
                                        )}
                                        role="option"
                                        aria-selected={active}
                                    >
                                        <Icon className="h-4 w-4 text-white/80" />
                                        <span className="flex-1">{meta.label}</span>
                                        {active ? <CheckCircle2 className="h-4 w-4 text-emerald-200" /> : null}
                                    </button>
                                );
                            })}
                        </div>
                    </motion.div>
                ) : null}
            </AnimatePresence>
        </div>
    );
}

/* ---------------- Page ---------------- */

export default function CustomerPaymentPage() {
    const params = useParams();
    const router = useRouter();

    const orderId = React.useMemo(() => normalizeParam((params as any)?.orderId), [params]);

    const [uid, setUid] = React.useState<string | null>(null);
    const [order, setOrder] = React.useState<Order | null>(null);

    const [loading, setLoading] = React.useState(true);
    const [submitting, setSubmitting] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);

    const [method, setMethod] = React.useState<PayMethod>("CARD");
    const [success, setSuccess] = React.useState(false);

    const redirectTimer = React.useRef<number | null>(null);

    // ✅ FIX: auth can be typed as Auth | null in your project
    React.useEffect(() => {
        if (!auth) {
            setUid(null);
            return;
        }
        const unsub = onAuthStateChanged(auth, (u) => setUid(u?.uid ?? null));
        return () => unsub();
    }, []);

    const load = React.useCallback(async () => {
        if (!orderId) {
            setOrder(null);
            setLoading(false);
            setError("Invalid order link (missing order id).");
            return;
        }

        setLoading(true);
        setError(null);

        try {
            const o = await getOrderById(orderId);

            if (!o) {
                setOrder(null);
                setError("Order not found.");
                return;
            }

            if (!o.id || o.id !== orderId) (o as any).id = orderId;

            setOrder(o);
        } catch (e: any) {
            if (isPermissionError(e)) {
                setError(
                    "You don't have permission to view this order. Ensure the order belongs to your account and Firestore rules allow customer read."
                );
            } else {
                setError(e?.message ?? "Failed to load order.");
            }
        } finally {
            setLoading(false);
        }
    }, [orderId]);

    React.useEffect(() => {
        void load();
    }, [load]);

    React.useEffect(() => {
        return () => {
            if (redirectTimer.current) window.clearTimeout(redirectTimer.current);
        };
    }, []);

    const onPay = React.useCallback(async () => {
        setError(null);

        if (!uid) {
            setError("You must be logged in.");
            toast.error("Please sign in again.");
            return;
        }
        if (!orderId) {
            setError("Invalid order link (missing order id).");
            return;
        }
        if (!order) {
            setError("Order not loaded yet. Please retry.");
            return;
        }
        if (submitting || success) return;

        setSubmitting(true);
        try {
            const payment = await createPayment(orderId, uid, Number(order.total), method);

            // ✅ handle both return types (string id OR object with id)
            const paymentId = String((payment as any)?.id ?? payment);
            await markPaymentPaid(paymentId);

            // ✅ demo: move to APPROVED after payment
            await updateOrderStatus(orderId, "APPROVED");

            setSuccess(true);
            toast.success("Payment successful", { description: "Redirecting to your order…" });

            redirectTimer.current = window.setTimeout(() => {
                router.replace(`/customer/orders/${orderId}`);
            }, 900);
        } catch (e: any) {
            setError(e?.message ?? "Payment failed.");
            toast.error("Payment failed");
        } finally {
            setSubmitting(false);
        }
    }, [uid, orderId, order, method, router, submitting, success]);

    const itemsTotal =
        order?.items?.reduce((sum, it) => sum + Number(it.unitPrice) * Number(it.qty), 0) ?? 0;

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
                    {/* Top bar */}
                    <motion.div variants={fadeUp} className="mb-6">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex items-center gap-2">
                                <Link
                                    href="/customer/orders"
                                    className={cx(
                                        "inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold",
                                        "border-white/10 bg-white/[0.06] text-white/90 hover:bg-white/[0.10]",
                                        "transition motion-reduce:transition-none"
                                    )}
                                >
                                    <ArrowLeft className="h-4 w-4" />
                                    Orders
                                </Link>

                                <div className="hidden sm:flex items-center gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-semibold text-white/80">
                    <Receipt className="h-3.5 w-3.5" />
                    Payment
                  </span>
                                    <MethodPill method={method} />
                                </div>
                            </div>

                            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs text-white/70">
                                <ShieldCheck className="h-3.5 w-3.5" />
                                Secure checkout
                            </div>
                        </div>
                    </motion.div>

                    {/* Header */}
                    <motion.div variants={fadeUp}>
                        <GlassCard className="p-6 sm:p-7">
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                                <div className="space-y-2">
                                    <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs text-white/70">
                                        <Sparkles className="h-3.5 w-3.5" />
                                        Customer • Payment
                                    </div>

                                    <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">Order Payment</h1>
                                    <p className="text-sm text-white/60">
                                        Complete payment to confirm your order. This is a demo flow.
                                    </p>
                                    {orderId ? (
                                        <p className="text-xs text-white/45">
                                            Order ID: <span className="font-mono text-white/70">{orderId}</span>
                                        </p>
                                    ) : null}
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-semibold text-white/80">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Encrypted
                  </span>
                                    {success ? (
                                        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-100">
                      <BadgeCheck className="h-3.5 w-3.5" />
                      Paid
                    </span>
                                    ) : null}
                                </div>
                            </div>
                        </GlassCard>
                    </motion.div>

                    {/* Banners */}
                    <AnimatePresence>
                        {error ? (
                            <Banner
                                tone="error"
                                title="Payment failed"
                                message={error}
                                action={
                                    <button
                                        type="button"
                                        onClick={load}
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
                        ) : null}
                    </AnimatePresence>

                    <AnimatePresence>
                        {success ? (
                            <Banner
                                tone="success"
                                title="Payment successful"
                                message="Your payment was recorded. Redirecting to your order…"
                                action={
                                    orderId ? (
                                        <button
                                            type="button"
                                            onClick={() => router.replace(`/customer/orders/${orderId}`)}
                                            className={cx(
                                                "inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-2 text-sm font-semibold",
                                                "border-emerald-500/30 bg-emerald-500/10 text-emerald-50 hover:bg-emerald-500/20",
                                                "transition motion-reduce:transition-none"
                                            )}
                                        >
                                            View order <ChevronRight className="h-4 w-4" />
                                        </button>
                                    ) : null
                                }
                            />
                        ) : null}
                    </AnimatePresence>

                    {/* Body */}
                    {loading ? (
                        <motion.div variants={fadeUp} className="mt-6 grid gap-4 lg:grid-cols-5">
                            <div className="lg:col-span-3">
                                <SkeletonCard />
                            </div>
                            <div className="lg:col-span-2">
                                <SkeletonCard />
                            </div>
                        </motion.div>
                    ) : !order ? (
                        <motion.div variants={fadeUp} className="mt-6">
                            <GlassCard className="p-10 text-center">
                                <div className="mx-auto grid h-14 w-14 place-items-center rounded-3xl border border-white/10 bg-white/[0.06] text-white/85">
                                    <Receipt className="h-6 w-6" />
                                </div>
                                <p className="mt-4 font-semibold text-white/90">Order not found.</p>
                                <p className="mt-2 text-sm text-white/60">The order may have been removed or the link is invalid.</p>
                                <button
                                    type="button"
                                    onClick={() => router.replace("/customer/orders")}
                                    className={cx(
                                        "mt-6 inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold",
                                        "border-white/10 bg-white/[0.06] text-white/90 hover:bg-white/[0.10]",
                                        "transition motion-reduce:transition-none"
                                    )}
                                >
                                    Go to orders <ChevronRight className="h-4 w-4" />
                                </button>
                            </GlassCard>
                        </motion.div>
                    ) : (
                        <div className="mt-6 grid gap-4 lg:grid-cols-5">
                            {/* Left: Summary */}
                            <motion.div variants={fadeUp} className="lg:col-span-3">
                                <GlassCard className="p-6">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-center gap-3">
                                            <div className="grid h-11 w-11 place-items-center rounded-3xl border border-white/10 bg-white/[0.06] text-white/85">
                                                <Receipt className="h-5 w-5" />
                                            </div>
                                            <div>
                                                <h2 className="text-base font-semibold text-white/90">Order summary</h2>
                                                <p className="mt-1 text-sm text-white/55">Review items and confirm payment.</p>
                                            </div>
                                        </div>

                                        <span className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-semibold text-white/80">
                      {order.items?.length ?? 0} items
                    </span>
                                    </div>

                                    <div className="mt-5 divide-y divide-white/10">
                                        {order.items.map((item, idx) => (
                                            <div key={idx} className="flex items-start justify-between gap-4 py-3">
                                                <div className="min-w-0">
                                                    <p className="truncate text-sm font-semibold text-white/90">{item.name}</p>
                                                    <p className="mt-1 text-xs text-white/55">
                                                        Qty {Number(item.qty)} • Unit {formatMoney(Number(item.unitPrice))}
                                                    </p>
                                                </div>
                                                <p className="shrink-0 text-sm font-semibold text-white/95">
                                                    {formatMoney(Number(item.unitPrice) * Number(item.qty))}
                                                </p>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="mt-5 rounded-3xl border border-white/10 bg-black/20 p-5 backdrop-blur">
                                        <div className="flex items-center justify-between text-sm">
                                            <span className="text-white/60">Items total</span>
                                            <span className="font-medium text-white/85">{formatMoney(itemsTotal)}</span>
                                        </div>
                                        <div className="mt-2 flex items-center justify-between text-sm">
                                            <span className="text-white/60">Delivery</span>
                                            <span className="text-white/50">Included</span>
                                        </div>
                                        <div className="mt-3 h-px bg-white/10" />
                                        <div className="mt-3 flex items-center justify-between">
                                            <span className="text-sm font-semibold text-white/85">Total</span>
                                            <span className="text-lg font-semibold text-white">{formatMoney(Number(order.total))}</span>
                                        </div>
                                    </div>
                                </GlassCard>
                            </motion.div>

                            {/* Right: Payment */}
                            <motion.div variants={fadeUp} className="lg:col-span-2">
                                <GlassCard className="p-6">
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <h2 className="text-base font-semibold text-white/90">Payment</h2>
                                            <p className="mt-1 text-sm text-white/55">Choose a method and confirm.</p>
                                        </div>
                                        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-semibold text-white/80">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Verified
                    </span>
                                    </div>

                                    {/* ✅ Custom dropdown (NO native select) */}
                                    <div className="mt-4">
                                        <label className="block text-xs font-medium text-white/70">Payment method</label>
                                        <div className="mt-2">
                                            <MethodDropdown value={method} onChange={setMethod} disabled={submitting || success} />
                                        </div>
                                        <p className="mt-2 text-xs text-white/45">Demo payments only — no real transaction is performed.</p>
                                    </div>

                                    <div className="mt-5">
                                        <PaymentForm
                                            method={method as any}
                                            amount={Number(order.total)}
                                            disabled={submitting || success}
                                            submitting={submitting}
                                            onSuccess={onPay as any}
                                            onSubmit={onPay as any}
                                            onError={(msg: any) => setError(String(msg ?? "Payment failed."))}
                                            orderId={orderId as any}
                                        />
                                    </div>

                                    <div className="mt-4 rounded-3xl border border-white/10 bg-black/20 p-5 text-xs text-white/55 backdrop-blur">
                                        <div className="flex items-center justify-between">
                                            <span>Amount</span>
                                            <span className="font-semibold text-white/85">{formatMoney(Number(order.total))}</span>
                                        </div>
                                        <div className="mt-2 flex items-center justify-between">
                                            <span>Status after payment</span>
                                            <span className="font-medium text-white/70">APPROVED</span>
                                        </div>
                                    </div>

                                    <motion.button
                                        type="button"
                                        whileTap={{ scale: 0.985 }}
                                        onClick={onPay}
                                        disabled={submitting || success}
                                        className={cx(
                                            "mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold",
                                            "bg-cyan-500/90 text-slate-950 hover:bg-cyan-400",
                                            "border border-white/10 shadow-[0_12px_30px_-18px_rgba(34,211,238,0.9)]",
                                            "transition motion-reduce:transition-none",
                                            (submitting || success) && "cursor-not-allowed opacity-60 hover:bg-cyan-500/90"
                                        )}
                                    >
                                        {submitting ? (
                                            <>
                                                <Loader2 className="h-4 w-4 animate-spin" />
                                                Processing…
                                            </>
                                        ) : success ? (
                                            <>
                                                <CheckCircle2 className="h-4 w-4" />
                                                Paid
                                            </>
                                        ) : (
                                            <>
                                                Pay now <ChevronRight className="h-4 w-4" />
                                            </>
                                        )}
                                    </motion.button>

                                    <p className="mt-3 text-xs text-white/45">
                                        By continuing, you agree to proceed with this demo payment flow.
                                    </p>
                                </GlassCard>
                            </motion.div>
                        </div>
                    )}
                </motion.div>
            </div>
        </ProtectedRoute>
    );
}