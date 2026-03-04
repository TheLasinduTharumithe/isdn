// src/app/rdc/orders/page.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
    RefreshCw,
    Search,
    PackageCheck,
    CheckCircle2,
    ClipboardList,
    Boxes,
    Sparkles,
    AlertTriangle,
    X,
    ChevronDown,
    ChevronUp,
    ShieldCheck,
    BadgeCheck,
    CircleDollarSign,
    Hash,
    Truck,
} from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";
import OrderTable from "@/components/OrderTable";

import { auth } from "@/lib/firebase";
import { getUserDoc } from "@/services/users.service";
import {
    listOrdersByRdc,
    approveOrder,
    packOrderAndDecreaseInventory,
} from "@/services/orders.service";

import type { Order } from "@/types";

function money(n: number) {
    return `LKR ${Number(n || 0).toFixed(2)}`;
}

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function statusTone(status?: string) {
    // NOTE: Keep your existing statuses, but return dark/glass-friendly tones.
    switch (status) {
        case "PLACED":
            return "border-amber-200/30 bg-amber-500/10 text-amber-100";
        case "APPROVED":
            return "border-sky-200/30 bg-sky-500/10 text-sky-100";
        case "PACKED":
            return "border-emerald-200/30 bg-emerald-500/10 text-emerald-100";
        case "OUT_FOR_DELIVERY":
            return "border-indigo-200/30 bg-indigo-500/10 text-indigo-100";
        case "DELIVERED":
            return "border-emerald-200/30 bg-emerald-500/10 text-emerald-100";
        case "CANCELLED":
            return "border-rose-200/30 bg-rose-500/10 text-rose-100";
        default:
            return "border-white/10 bg-white/5 text-white/80";
    }
}

function statusLabel(status?: string) {
    if (!status) return "Unknown";
    return String(status).replaceAll("_", " ");
}

function statusIcon(status?: string) {
    switch (status) {
        case "PLACED":
            return ClipboardList;
        case "APPROVED":
            return BadgeCheck;
        case "PACKED":
            return PackageCheck;
        case "OUT_FOR_DELIVERY":
            return Truck;
        case "DELIVERED":
            return CheckCircle2;
        case "CANCELLED":
            return X;
        default:
            return ShieldCheck;
    }
}

function extractProductIdFromError(msg: string) {
    const m1 = msg.match(/Insufficient stock(?: for)?\s+"([^"]+)"/i);
    if (m1?.[1]) return m1[1];
    const m2 = msg.match(/Insufficient stock(?: for)?\s+([A-Za-z0-9_-]+)/i);
    return m2?.[1] ?? null;
}

function SkeletonRow() {
    return (
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06] p-5 shadow-[0_18px_60px_-30px_rgba(0,0,0,0.7)] backdrop-blur-xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                    <div className="h-4 w-56 animate-pulse rounded bg-white/15" />
                    <div className="mt-2 h-3 w-80 animate-pulse rounded bg-white/10" />
                </div>
                <div className="flex items-center gap-2">
                    <div className="h-7 w-24 animate-pulse rounded-full bg-white/10" />
                    <div className="h-9 w-28 animate-pulse rounded-2xl bg-white/10" />
                </div>
            </div>
            <div className="mt-4 h-20 w-full animate-pulse rounded-2xl bg-white/5" />

            <style jsx>{`
                @media (prefers-reduced-motion: reduce) {
                    :global(.animate-pulse) {
                        animation: none !important;
                    }
                }
            `}</style>
        </div>
    );
}

function StatCard({
                      label,
                      value,
                      Icon,
                  }: {
    label: string;
    value: React.ReactNode;
    Icon: React.ComponentType<{ className?: string }>;
}) {
    return (
        <motion.div
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.99 }}
            className="relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06] p-4 shadow-[0_18px_60px_-30px_rgba(0,0,0,0.7)] backdrop-blur-xl"
        >
            <div aria-hidden className="pointer-events-none absolute -left-10 -top-10 h-32 w-32 rounded-full bg-white/10 blur-3xl" />
            <div className="relative flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-white/5">
                    <Icon className="h-5 w-5 text-white/80" />
                </div>
                <div className="min-w-0">
                    <div className="text-xs text-white/65">{label}</div>
                    <div className="mt-0.5 text-xl font-semibold text-white">{value}</div>
                </div>
            </div>
        </motion.div>
    );
}

function ErrorCallout({
                          message,
                          productId,
                          onClear,
                      }: {
    message: string;
    productId: string | null;
    onClear: () => void;
}) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative overflow-hidden rounded-3xl border border-rose-200/30 bg-rose-500/10 p-4 text-sm text-rose-50 shadow-[0_18px_60px_-30px_rgba(0,0,0,0.7)] backdrop-blur-xl"
        >
            <div aria-hidden className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-rose-500/20 blur-3xl" />

            <div className="relative flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <div className="flex items-center gap-2 font-semibold text-rose-50">
                        <AlertTriangle className="h-4 w-4" />
                        Something went wrong
                    </div>
                    <p className="mt-1 text-rose-100/90">{message}</p>

                    {productId ? (
                        <div className="mt-3 rounded-2xl border border-rose-200/20 bg-black/20 p-3 text-rose-50">
                            <div className="text-xs font-semibold">Fix this stock issue</div>
                            <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs text-rose-100/90">
                                <li>
                                    Go to <span className="font-mono">RDC → Inventory</span>
                                </li>
                                <li>
                                    In <span className="font-mono">Product ID</span> paste:{" "}
                                    <span className="rounded border border-rose-200/20 bg-black/20 px-1.5 py-0.5 font-mono">
                    {productId}
                  </span>
                                </li>
                                <li>
                                    Set <span className="font-mono">Qty</span> to at least the required amount, then click{" "}
                                    <b>Add / Update</b>
                                </li>
                                <li>Come back here and try Pack again.</li>
                            </ol>
                            <div className="mt-2 text-[11px] text-rose-100/80">
                                Tip: Product ID must match <span className="font-mono">items[].productId</span> inside the order.
                            </div>
                            <div className="mt-3">
                                <Link
                                    href="/rdc/inventory"
                                    className="inline-flex items-center gap-2 rounded-2xl border border-rose-200/20 bg-white/10 px-3 py-2 text-xs font-semibold text-rose-50 shadow-sm transition hover:bg-white/15"
                                >
                                    <Boxes className="h-4 w-4" />
                                    Open Inventory
                                </Link>
                            </div>
                        </div>
                    ) : null}
                </div>

                <button
                    type="button"
                    onClick={onClear}
                    className="inline-flex items-center gap-2 rounded-2xl border border-rose-200/20 bg-white/10 px-3 py-2 text-xs font-semibold text-rose-50 shadow-sm transition hover:bg-white/15"
                >
                    <X className="h-4 w-4" />
                    Dismiss
                </button>
            </div>
        </motion.div>
    );
}

/** Upgraded confirm dialog with AnimatePresence (still local, no extra files). */
function ConfirmDialog({
                           open,
                           title,
                           description,
                           confirmText = "Confirm",
                           cancelText = "Cancel",
                           destructive = false,
                           busy = false,
                           onConfirm,
                           onClose,
                       }: {
    open: boolean;
    title: string;
    description?: React.ReactNode;
    confirmText?: string;
    cancelText?: string;
    destructive?: boolean;
    busy?: boolean;
    onConfirm: () => void | Promise<void>;
    onClose: () => void;
}) {
    React.useEffect(() => {
        if (!open) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [open, onClose]);

    return (
        <AnimatePresence>
            {open ? (
                <motion.div
                    className="fixed inset-0 z-[1000] flex items-end justify-center p-4 sm:items-center"
                    role="dialog"
                    aria-modal="true"
                    aria-label={title}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                >
                    <motion.button
                        type="button"
                        className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
                        onClick={onClose}
                        aria-label="Close dialog"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                    />
                    <motion.div
                        className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-white/10 bg-[#0b1220]/92 text-white shadow-[0_30px_90px_-40px_rgba(0,0,0,0.85)] backdrop-blur-xl"
                        initial={{ opacity: 0, y: 18, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.98 }}
                        transition={{ duration: 0.2 }}
                    >
                        <div aria-hidden className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />

                        <div className="relative p-5">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <div className="text-sm font-semibold text-white">{title}</div>
                                    {description ? (
                                        <div className="mt-2 text-sm leading-relaxed text-white/75">{description}</div>
                                    ) : null}
                                </div>

                                <button
                                    type="button"
                                    onClick={onClose}
                                    disabled={busy}
                                    className={cx(
                                        "inline-flex items-center justify-center rounded-2xl border px-2.5 py-2 text-sm shadow-sm transition",
                                        busy
                                            ? "cursor-not-allowed border-white/10 bg-white/5 text-white/35"
                                            : "border-white/10 bg-white/5 text-white hover:bg-white/10"
                                    )}
                                    aria-label="Close"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>

                            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                                <button
                                    type="button"
                                    onClick={onClose}
                                    disabled={busy}
                                    className={cx(
                                        "inline-flex items-center justify-center rounded-2xl border px-4 py-2 text-sm font-semibold shadow-sm transition",
                                        busy
                                            ? "cursor-not-allowed border-white/10 bg-white/5 text-white/40"
                                            : "border-white/10 bg-white/5 text-white hover:bg-white/10"
                                    )}
                                >
                                    {cancelText}
                                </button>
                                <button
                                    type="button"
                                    onClick={onConfirm}
                                    disabled={busy}
                                    className={cx(
                                        "inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-2 text-sm font-semibold shadow-sm transition",
                                        busy
                                            ? "cursor-not-allowed bg-white/10 text-white/50"
                                            : destructive
                                                ? "bg-rose-600 text-white hover:bg-rose-500"
                                                : "bg-white text-black hover:bg-white/90"
                                    )}
                                >
                                    {busy ? (
                                        <>
                                            <RefreshCw className="h-4 w-4 animate-spin" />
                                            Working…
                                        </>
                                    ) : (
                                        <>
                                            <PackageCheck className="h-4 w-4" />
                                            {confirmText}
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>

                        <style jsx>{`
              @media (prefers-reduced-motion: reduce) {
                :global(*) {
                  scroll-behavior: auto !important;
                }
              }
            `}</style>
                    </motion.div>
                </motion.div>
            ) : null}
        </AnimatePresence>
    );
}

export default function RdcOrdersPage() {
    const reduce = useReducedMotion();

    const [uid, setUid] = React.useState<string | null>(null);
    const [rdcId, setRdcId] = React.useState<string | null>(null);

    const [loading, setLoading] = React.useState(true);
    const [busyId, setBusyId] = React.useState<string | null>(null);
    const [error, setError] = React.useState<string | null>(null);
    const [orders, setOrders] = React.useState<Order[]>([]);

    const [q, setQ] = React.useState("");
    const [expanded, setExpanded] = React.useState<Record<string, boolean>>({});

    const [confirmOpen, setConfirmOpen] = React.useState(false);
    const [confirmOrderId, setConfirmOrderId] = React.useState<string | null>(null);

    React.useEffect(() => {
        if (!auth) {
            setUid(null);
            return;
        }

        const unsub = onAuthStateChanged(auth, (u) => {
            setUid(u?.uid ?? null);
        });

        return () => unsub();
    }, []);

    React.useEffect(() => {
        let alive = true;
        if (!uid) return;

        (async () => {
            try {
                const u = await getUserDoc(uid);
                if (!alive) return;
                setRdcId(u?.rdcId ?? null);
            } catch (e: any) {
                if (!alive) return;
                setRdcId(null);
                setError(e?.message ?? "Failed to load your user profile.");
            }
        })();

        return () => {
            alive = false;
        };
    }, [uid]);

    const load = React.useCallback(async () => {
        if (!rdcId) return;

        setLoading(true);
        setError(null);

        try {
            const list = await listOrdersByRdc(rdcId);
            setOrders(list);
        } catch (e: any) {
            setError(e?.message ?? "Failed to load RDC orders.");
        } finally {
            setLoading(false);
        }
    }, [rdcId]);

    React.useEffect(() => {
        load();
    }, [load]);

    const handleApprove = async (orderId: string) => {
        setBusyId(orderId);
        setError(null);

        try {
            await approveOrder(orderId);
            await load();
        } catch (e: any) {
            setError(e?.message ?? "Failed to approve order.");
        } finally {
            setBusyId(null);
        }
    };

    const requestPack = (orderId: string) => {
        setConfirmOrderId(orderId);
        setConfirmOpen(true);
    };

    const handlePackConfirmed = async () => {
        if (!confirmOrderId) return;
        const orderId = confirmOrderId;

        setBusyId(orderId);
        setError(null);

        try {
            await packOrderAndDecreaseInventory(orderId);
            setConfirmOpen(false);
            setConfirmOrderId(null);
            await load();
        } catch (e: any) {
            setConfirmOpen(false);
            setConfirmOrderId(null);
            setError(e?.message ?? "Failed to pack order.");
        } finally {
            setBusyId(null);
        }
    };

    const stats = React.useMemo(() => {
        const total = orders.length;
        const placed = orders.filter((o) => o.status === "PLACED").length;
        const approved = orders.filter((o) => o.status === "APPROVED").length;
        const packed = orders.filter((o) => o.status === "PACKED").length;
        return { total, placed, approved, packed };
    }, [orders]);

    const filteredOrders = React.useMemo(() => {
        const term = q.trim().toLowerCase();
        if (!term) return orders;

        return orders.filter((o) => {
            const id = String(o.id ?? "").toLowerCase();
            const status = String(o.status ?? "").toLowerCase();
            const itemNames = (o.items ?? [])
                .map((it) => String((it as any)?.name ?? "").toLowerCase())
                .join(" ");
            const productIds = (o.items ?? [])
                .map((it) => String((it as any)?.productId ?? "").toLowerCase())
                .join(" ");
            return id.includes(term) || status.includes(term) || itemNames.includes(term) || productIds.includes(term);
        });
    }, [orders, q]);

    const insufficientStockProductId = React.useMemo(() => {
        if (!error) return null;
        return extractProductIdFromError(error);
    }, [error]);

    const selectedConfirmOrder = React.useMemo(() => {
        if (!confirmOrderId) return null;
        return orders.find((o) => String(o.id) === String(confirmOrderId)) ?? null;
    }, [confirmOrderId, orders]);

    // Premium tokens (dark/glass)
    const surface =
        "relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06] shadow-[0_18px_60px_-30px_rgba(0,0,0,0.7)] backdrop-blur-xl";

    const headerAnim = reduce
        ? {}
        : {
            initial: { opacity: 0, y: 10 },
            animate: { opacity: 1, y: 0 },
            transition: { duration: 0.35 },
        };

    const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        // hover spotlight (no extra component)
        const el = e.currentTarget;
        const r = el.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width) * 100;
        const y = ((e.clientY - r.top) / r.height) * 100;
        el.style.setProperty("--x", `${x}%`);
        el.style.setProperty("--y", `${y}%`);
    };

    return (
        <ProtectedRoute allowRoles={["rdc"]}>
            <div onPointerMove={onPointerMove} className="relative space-y-6 text-white">
                {/* Background */}
                <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
                    <div className="absolute -top-40 left-1/2 h-[520px] w-[920px] -translate-x-1/2 rounded-full bg-gradient-to-r from-cyan-500/18 via-violet-500/18 to-amber-500/18 blur-3xl" />
                    <div className="absolute inset-0 bg-[radial-gradient(900px_circle_at_25%_15%,rgba(34,211,238,0.12),transparent_55%),radial-gradient(800px_circle_at_75%_20%,rgba(167,139,250,0.12),transparent_55%),radial-gradient(700px_circle_at_60%_85%,rgba(251,191,36,0.10),transparent_55%)]" />
                    <div className="absolute inset-0 opacity-[0.12] [background-image:radial-gradient(rgba(255,255,255,0.9)_1px,transparent_1px)] [background-size:18px_18px]" />
                </div>

                {/* Header */}
                <motion.div {...headerAnim} className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-xs text-white/70 backdrop-blur">
                            <ShieldCheck className="h-4 w-4 text-cyan-200" />
                            RDC • Orders Console
                            <span className="ml-1 inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-white/70">
                <Sparkles className="h-3.5 w-3.5" />
                Premium UI
              </span>
                        </div>

                        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                            RDC Orders
                        </h1>
                        <p className="mt-1 text-sm text-white/70">
                            Approve and pack orders for your distribution centre — with clear actions and safer confirmations.
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        <motion.button
                            whileTap={{ scale: 0.98 }}
                            type="button"
                            onClick={load}
                            disabled={loading || !rdcId}
                            className={cx(
                                "inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-sm font-semibold shadow-sm transition",
                                loading || !rdcId
                                    ? "cursor-not-allowed border-white/10 bg-white/5 text-white/40"
                                    : "border-white/10 bg-white/[0.08] text-white hover:bg-white/[0.12]"
                            )}
                        >
                            <RefreshCw className={cx("h-4 w-4", loading ? "animate-spin" : "")} />
                            {loading ? "Refreshing…" : "Refresh"}
                        </motion.button>
                    </div>
                </motion.div>

                {/* Alerts */}
                {!rdcId && !loading ? (
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="rounded-3xl border border-amber-200/25 bg-amber-500/10 p-4 text-sm text-amber-50 shadow-[0_18px_60px_-30px_rgba(0,0,0,0.7)] backdrop-blur-xl"
                    >
                        <div className="flex items-start gap-2 font-semibold">
                            <AlertTriangle className="mt-0.5 h-4 w-4 text-amber-200" />
                            RDC ID missing
                        </div>
                        <p className="mt-1 text-amber-100/90">
                            Your account has no RDC ID. Please set <b>rdcId</b> in your user profile (Firestore{" "}
                            <span className="font-mono">users/{uid}</span>).
                        </p>
                    </motion.div>
                ) : null}

                {error ? (
                    <ErrorCallout message={error} productId={insufficientStockProductId} onClear={() => setError(null)} />
                ) : null}

                {/* Controls + stats */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    <div className="lg:col-span-8">
                        <div className={cx(surface, "p-4")}>
                            <div
                                aria-hidden
                                className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 hover:opacity-100"
                                style={{
                                    background:
                                        "radial-gradient(650px circle at var(--x,50%) var(--y,50%), rgba(255,255,255,0.10), transparent 55%)",
                                }}
                            />

                            <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                                        <ClipboardList className="h-4 w-4 text-white/80" />
                                        Overview
                                    </div>
                                    <div className="mt-1 text-xs text-white/70">
                                        Search, review, then expand an order for details & actions.
                                    </div>
                                </div>

                                <label className="relative block w-full sm:w-[440px]">
                                    <span className="sr-only">Search orders</span>
                                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
                                    <input
                                        value={q}
                                        onChange={(e) => setQ(e.target.value)}
                                        placeholder="Search by order ID, status, item name, or productId…"
                                        className="h-10 w-full rounded-2xl border border-white/10 bg-white/5 pl-10 pr-3 text-sm text-white shadow-sm outline-none transition placeholder:text-white/35 focus:border-white/20 focus:ring-2 focus:ring-white/10"
                                    />
                                </label>
                            </div>

                            <div className="relative mt-3 flex flex-wrap items-center gap-2 text-xs text-white/70">
                <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 font-medium text-white/80">
                  Placed → Approve
                </span>
                                <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 font-medium text-white/80">
                  Approved → Pack (updates stock)
                </span>
                                <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 font-medium text-white/80">
                  Tip: Fix “Insufficient stock” in Inventory
                </span>
                            </div>
                        </div>
                    </div>

                    <div className="lg:col-span-4">
                        <div className="grid grid-cols-2 gap-3">
                            <StatCard label="Total" value={loading ? "—" : stats.total} Icon={Hash} />
                            <StatCard label="Placed" value={loading ? "—" : stats.placed} Icon={ClipboardList} />
                            <StatCard label="Approved" value={loading ? "—" : stats.approved} Icon={CheckCircle2} />
                            <StatCard label="Packed" value={loading ? "—" : stats.packed} Icon={PackageCheck} />
                        </div>
                    </div>
                </div>

                {/* Content */}
                {loading ? (
                    <div className="space-y-3">
                        <SkeletonRow />
                        <SkeletonRow />
                        <SkeletonRow />
                    </div>
                ) : !filteredOrders.length ? (
                    <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={cx(surface, "p-10 text-center")}
                    >
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
                            <Sparkles className="h-5 w-5 text-white/70" />
                        </div>
                        <div className="mt-4 text-sm font-semibold text-white">No orders found</div>
                        <p className="mt-1 text-sm text-white/70">
                            {q.trim() ? "Try a different search term." : "There are no orders for this RDC yet."}
                        </p>
                    </motion.div>
                ) : (
                    <div className="space-y-4">
                        {/* Overview table */}
                        <div className={cx(surface, "p-4")}>
                            <div className="flex items-center justify-between gap-3">
                                <div>
                                    <div className="text-sm font-semibold text-white">Orders table</div>
                                    <div className="mt-1 text-xs text-white/70">
                                        Showing {filteredOrders.length} of {orders.length}
                                    </div>
                                </div>

                                <div className="hidden items-center gap-2 sm:flex">
                  <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-white/80">
                    Expand below for actions
                  </span>
                                </div>
                            </div>

                            <div className="mt-4 overflow-x-auto">
                                <div className="min-w-[860px]">
                                    <OrderTable
                                        orders={filteredOrders}
                                        onApprove={handleApprove}
                                        onPack={(orderId: string) => requestPack(orderId)}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Expandable details list */}
                        <div className={cx(surface, "overflow-hidden")}>
                            <div className="border-b border-white/10 p-4">
                                <div className="text-sm font-semibold text-white">Order details</div>
                                <div className="mt-1 text-xs text-white/70">
                                    Expand an order to see items and perform actions.
                                </div>
                            </div>

                            <div className="divide-y divide-white/10">
                                {filteredOrders.map((o) => {
                                    const id = String(o.id);
                                    const isOpen = Boolean(expanded[id]);
                                    const canApprove = o.status === "PLACED";
                                    const canPack = o.status === "APPROVED";
                                    const isBusy = busyId === id;

                                    const StatusIco = statusIcon(o.status);
                                    const caret = isOpen ? ChevronUp : ChevronDown;

                                    return (
                                        <div key={id} className="p-4">
                                            <motion.button
                                                whileTap={{ scale: 0.995 }}
                                                type="button"
                                                onClick={() => setExpanded((prev) => ({ ...prev, [id]: !isOpen }))}
                                                className="group flex w-full items-start justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-left shadow-sm transition hover:bg-white/10"
                                                aria-expanded={isOpen}
                                            >
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2 text-xs text-white/60">
                                                        <Hash className="h-4 w-4" />
                                                        Order ID
                                                    </div>
                                                    <div className="mt-0.5 break-all text-sm font-semibold text-white">{id}</div>

                                                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-white/70">
                            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
                              Items: <span className="font-semibold text-white">{o.items?.length ?? 0}</span>
                            </span>
                                                        <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
                              Total:{" "}
                                                            <span className="font-semibold text-white">
                                {money((o as any).total)}
                              </span>
                            </span>
                                                    </div>
                                                </div>

                                                <div className="flex shrink-0 flex-col items-end gap-2">
                          <span
                              className={cx(
                                  "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold",
                                  statusTone(o.status)
                              )}
                          >
                            <StatusIco className="h-4 w-4" />
                              {statusLabel(o.status)}
                          </span>

                                                    <span className="inline-flex items-center gap-1 text-xs text-white/60">
                            {isOpen ? "Hide" : "Show"} details
                                                        {React.createElement(caret, { className: "h-4 w-4" })}
                          </span>
                                                </div>
                                            </motion.button>

                                            <AnimatePresence initial={false}>
                                                {isOpen ? (
                                                    <motion.div
                                                        initial={{ height: 0, opacity: 0 }}
                                                        animate={{ height: "auto", opacity: 1 }}
                                                        exit={{ height: 0, opacity: 0 }}
                                                        transition={{ duration: 0.22 }}
                                                        className="overflow-hidden"
                                                    >
                                                        <div className="mt-3 grid gap-3 lg:grid-cols-12">
                                                            <div className="lg:col-span-8">
                                                                <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur">
                                                                    <div className="flex items-center justify-between gap-2">
                                                                        <div className="text-xs font-semibold text-white">Order items</div>
                                                                        <div className="text-xs text-white/60">
                                                                            Product IDs must match Inventory
                                                                        </div>
                                                                    </div>

                                                                    <ul className="mt-3 space-y-2">
                                                                        {(o.items ?? []).map((it) => (
                                                                            <li
                                                                                key={String((it as any).productId ?? it.name)}
                                                                                className="flex items-start justify-between gap-3 rounded-2xl border border-white/10 bg-black/20 px-3 py-2"
                                                                            >
                                                                                <div className="min-w-0">
                                                                                    <div className="truncate text-sm font-semibold text-white">
                                                                                        {String((it as any).name ?? "Item")}
                                                                                    </div>
                                                                                    <div className="mt-0.5 text-xs text-white/70">
                                                                                        Product:{" "}
                                                                                        <span className="font-mono text-white/90">
                                              {String((it as any).productId ?? "—")}
                                            </span>
                                                                                    </div>
                                                                                    <div className="mt-0.5 text-xs text-white/70">
                                                                                        Unit: {money(Number((it as any).unitPrice))}
                                                                                    </div>
                                                                                </div>
                                                                                <div className="shrink-0 text-right">
                                                                                    <div className="rounded-xl border border-white/10 bg-white/5 px-2 py-1 text-xs font-semibold text-white">
                                                                                        Qty {Number((it as any).qty ?? 0)}
                                                                                    </div>
                                                                                </div>
                                                                            </li>
                                                                        ))}
                                                                    </ul>
                                                                </div>
                                                            </div>

                                                            <div className="lg:col-span-4">
                                                                <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur">
                                                                    <div className="text-xs font-semibold text-white">Actions</div>
                                                                    <div className="mt-1 text-xs text-white/70">
                                                                        Approve first, then pack to update inventory.
                                                                    </div>

                                                                    <div className="mt-4 flex flex-col gap-2">
                                                                        <motion.button
                                                                            whileTap={{ scale: 0.99 }}
                                                                            type="button"
                                                                            onClick={() => handleApprove(id)}
                                                                            disabled={!canApprove || isBusy}
                                                                            className={cx(
                                                                                "inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-2 text-sm font-semibold shadow-sm transition",
                                                                                !canApprove || isBusy
                                                                                    ? "cursor-not-allowed bg-white/10 text-white/50"
                                                                                    : "bg-white text-black hover:bg-white/90"
                                                                            )}
                                                                        >
                                                                            {isBusy && canApprove ? (
                                                                                <>
                                                                                    <RefreshCw className="h-4 w-4 animate-spin" />
                                                                                    Approving…
                                                                                </>
                                                                            ) : (
                                                                                <>
                                                                                    <CheckCircle2 className="h-4 w-4" />
                                                                                    Approve
                                                                                </>
                                                                            )}
                                                                        </motion.button>

                                                                        <motion.button
                                                                            whileTap={{ scale: 0.99 }}
                                                                            type="button"
                                                                            onClick={() => requestPack(id)}
                                                                            disabled={!canPack || isBusy}
                                                                            className={cx(
                                                                                "inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-2 text-sm font-semibold shadow-sm transition",
                                                                                !canPack || isBusy
                                                                                    ? "cursor-not-allowed bg-white/10 text-white/50"
                                                                                    : "bg-white text-black hover:bg-white/90"
                                                                            )}
                                                                        >
                                                                            {isBusy && canPack ? (
                                                                                <>
                                                                                    <RefreshCw className="h-4 w-4 animate-spin" />
                                                                                    Packing…
                                                                                </>
                                                                            ) : (
                                                                                <>
                                                                                    <PackageCheck className="h-4 w-4" />
                                                                                    Pack & update stock
                                                                                </>
                                                                            )}
                                                                        </motion.button>

                                                                        <div className="mt-2 rounded-2xl border border-white/10 bg-black/20 p-3 text-xs text-white/80">
                                                                            <div className="flex items-center gap-2 font-semibold text-white">
                                                                                <Sparkles className="h-4 w-4" />
                                                                                Tip
                                                                            </div>
                                                                            <p className="mt-1">
                                                                                If you see <b>Insufficient stock</b>, open Inventory and add/update the item’s{" "}
                                                                                <span className="font-mono">productId</span> with enough qty.
                                                                            </p>
                                                                            <div className="mt-2">
                                                                                <Link
                                                                                    href="/rdc/inventory"
                                                                                    className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-white/10"
                                                                                >
                                                                                    <Boxes className="h-4 w-4" />
                                                                                    Open Inventory
                                                                                </Link>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </motion.div>
                                                ) : null}
                                            </AnimatePresence>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                )}

                {/* Confirm dialog before packing */}
                <ConfirmDialog
                    open={confirmOpen}
                    title="Pack order and update stock?"
                    description={
                        selectedConfirmOrder ? (
                            <div className="space-y-3">
                                <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                                    <div className="flex items-center gap-2 text-xs text-white/60">
                                        <Hash className="h-4 w-4" />
                                        Order ID
                                    </div>
                                    <div className="mt-0.5 break-all text-sm font-semibold text-white">
                                        {String(selectedConfirmOrder.id)}
                                    </div>

                                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-white/70">
                    <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
                      Items:{" "}
                        <span className="font-semibold text-white">
                        {selectedConfirmOrder.items?.length ?? 0}
                      </span>
                    </span>
                                        <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
                      Total:{" "}
                                            <span className="font-semibold text-white">
                        {money(Number((selectedConfirmOrder as any).total))}
                      </span>
                    </span>
                                    </div>
                                </div>

                                <div className="rounded-2xl border border-white/10 bg-black/20 p-3 text-sm text-white/75">
                                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                                        <CircleDollarSign className="h-4 w-4" />
                                        What happens next
                                    </div>
                                    <div className="mt-2">
                                        This will decrease inventory quantities for each item and set the order status to{" "}
                                        <b className="text-white">PACKED</b>. If stock is insufficient, packing will fail.
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="text-sm text-white/75">
                                This will decrease inventory quantities and set the order status to{" "}
                                <b className="text-white">PACKED</b>.
                            </div>
                        )
                    }
                    confirmText="Yes, pack order"
                    cancelText="Cancel"
                    destructive={false}
                    busy={confirmOrderId ? busyId === confirmOrderId : false}
                    onConfirm={handlePackConfirmed}
                    onClose={() => {
                        if (confirmOrderId && busyId === confirmOrderId) return;
                        setConfirmOpen(false);
                        setConfirmOrderId(null);
                    }}
                />
            </div>
        </ProtectedRoute>
    );
}