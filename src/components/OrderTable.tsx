// src/components/OrderTable.tsx
import * as React from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
    ClipboardList,
    PackageCheck,
    CheckCircle2,
    XCircle,
    Truck,
    Sparkles,
    AlertTriangle,
    ChevronRight,
    Hash,
    CircleDollarSign,
    BadgeCheck,
} from "lucide-react";

import type { Order } from "@/types";

type Props = {
    orders: Order[];
    onApprove?: (id: string) => void;
    onPack?: (id: string) => void;

    /** Optional: make rows clickable (e.g., navigate to details page). */
    onRowClick?: (order: Order) => void;

    /** Optional: show skeleton rows (parent can pass loading state). */
    loading?: boolean;

    /** Optional: show an error callout (parent can pass error string). */
    error?: string | null;

    /** Optional: override empty text */
    emptyText?: string;
};

function formatMoney(value: number) {
    return `LKR ${Number(value || 0).toFixed(2)}`;
}

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function compactId(id?: string) {
    if (!id) return "—";
    if (id.length <= 10) return id;
    return `${id.slice(0, 6)}…${id.slice(-4)}`;
}

function statusLabel(status?: string) {
    return status || "UNKNOWN";
}

function statusMeta(status?: string) {
    // Dark/glass-friendly tones (works on both light/dark backgrounds)
    switch (status) {
        case "PLACED":
            return {
                icon: ClipboardList,
                badge: "border-amber-200/25 bg-amber-500/10 text-amber-100",
                dot: "bg-amber-400",
            };
        case "APPROVED":
            return {
                icon: BadgeCheck,
                badge: "border-sky-200/25 bg-sky-500/10 text-sky-100",
                dot: "bg-sky-400",
            };
        case "PACKED":
            return {
                icon: PackageCheck,
                badge: "border-violet-200/25 bg-violet-500/10 text-violet-100",
                dot: "bg-violet-400",
            };
        case "OUT_FOR_DELIVERY":
            return {
                icon: Truck,
                badge: "border-indigo-200/25 bg-indigo-500/10 text-indigo-100",
                dot: "bg-indigo-400",
            };
        case "DELIVERED":
            return {
                icon: CheckCircle2,
                badge: "border-emerald-200/25 bg-emerald-500/10 text-emerald-100",
                dot: "bg-emerald-400",
            };
        case "CANCELLED":
            return {
                icon: XCircle,
                badge: "border-rose-200/25 bg-rose-500/10 text-rose-100",
                dot: "bg-rose-400",
            };
        default:
            return {
                icon: Sparkles,
                badge: "border-white/10 bg-white/5 text-white/80",
                dot: "bg-white/40",
            };
    }
}

function StatusBadge({ status }: { status?: string }) {
    const meta = statusMeta(status);
    const Icon = meta.icon;

    return (
        <span
            className={cx(
                "inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider",
                meta.badge
            )}
            title={statusLabel(status)}
        >
      <span className={cx("h-1.5 w-1.5 rounded-full", meta.dot)} />
      <Icon className="h-3.5 w-3.5 opacity-90" />
            {statusLabel(status)}
    </span>
    );
}

function SkeletonRow({ showActions }: { showActions: boolean }) {
    return (
        <tr className="animate-pulse motion-reduce:animate-none">
            <td className="px-4 py-3 sm:px-5">
                <div className="h-4 w-28 rounded bg-white/15" />
                <div className="mt-1 h-3 w-40 rounded bg-white/10 sm:hidden" />
            </td>
            <td className="px-4 py-3 sm:px-5">
                <div className="h-6 w-28 rounded-full bg-white/12" />
            </td>
            <td className="px-4 py-3 sm:px-5 text-right">
                <div className="ml-auto h-4 w-24 rounded bg-white/15" />
            </td>
            {showActions && (
                <td className="px-4 py-3 sm:px-5">
                    <div className="ml-auto flex justify-end gap-2">
                        <div className="h-9 w-24 rounded-2xl bg-white/12" />
                        <div className="h-9 w-20 rounded-2xl bg-white/10" />
                    </div>
                </td>
            )}
        </tr>
    );
}

export default function OrderTable({
                                       orders,
                                       onApprove,
                                       onPack,
                                       onRowClick,
                                       loading,
                                       error,
                                       emptyText = "No orders available.",
                                   }: Props) {
    const reduce = useReducedMotion();

    const showActions = Boolean(onApprove || onPack);
    const rowClickable = Boolean(onRowClick);

    const tableWrapRef = React.useRef<HTMLDivElement | null>(null);

    const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        // Premium hover spotlight (no extra components)
        const el = tableWrapRef.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width) * 100;
        const y = ((e.clientY - r.top) / r.height) * 100;
        el.style.setProperty("--x", `${x}%`);
        el.style.setProperty("--y", `${y}%`);
    };

    return (
        <div
            ref={tableWrapRef}
            onPointerMove={onPointerMove}
            className={cx(
                "relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06]",
                "shadow-[0_18px_60px_-30px_rgba(0,0,0,0.7)] backdrop-blur-xl"
            )}
        >
            {/* soft glow + spotlight */}
            <div aria-hidden className="pointer-events-none absolute -left-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
            <div
                aria-hidden
                className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 hover:opacity-100"
                style={{
                    background:
                        "radial-gradient(650px circle at var(--x,50%) var(--y,50%), rgba(255,255,255,0.10), transparent 55%)",
                }}
            />

            {/* Header */}
            <div className="relative flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
                <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                        <ClipboardList className="h-4 w-4 text-white/80" />
                        Orders
                    </div>
                    <div className="mt-0.5 text-xs text-white/65">
                        {loading ? "Loading orders…" : `${orders.length} order(s)`}
                    </div>
                </div>

                <div className="hidden items-center gap-2 text-xs text-white/60 sm:flex">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
            <span className="h-2 w-2 rounded-full bg-white/30" />
            <span>{rowClickable ? "Tap a row for details" : "Overview table"}</span>
          </span>
                </div>
            </div>

            {/* Error */}
            <AnimatePresence>
                {error ? (
                    <motion.div
                        initial={reduce ? false : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
                        className="relative px-4 py-4 sm:px-5"
                    >
                        <div className="rounded-3xl border border-rose-200/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-50">
                            <div className="flex items-center gap-2 font-semibold">
                                <AlertTriangle className="h-4 w-4" />
                                Something went wrong
                            </div>
                            <div className="mt-1 text-rose-100/90">{error}</div>
                        </div>
                    </motion.div>
                ) : null}
            </AnimatePresence>

            {/* Table */}
            <div className="relative">
                {/* Responsive wrapper + mobile scroll */}
                <div className="overflow-x-auto">
                    <table className="min-w-[720px] w-full divide-y divide-white/10 text-sm">
                        <thead className="sticky top-0 z-10 bg-white/[0.05] text-left text-[11px] font-semibold uppercase tracking-wider text-white/60 backdrop-blur">
                        <tr>
                            <th className="px-4 py-3 sm:px-5">Order</th>
                            <th className="px-4 py-3 sm:px-5">Status</th>
                            <th className="px-4 py-3 sm:px-5 text-right">Total</th>
                            {showActions && <th className="px-4 py-3 sm:px-5 text-right">Actions</th>}
                        </tr>
                        </thead>

                        <tbody className="divide-y divide-white/10">
                        {loading ? (
                            <>
                                <SkeletonRow showActions={showActions} />
                                <SkeletonRow showActions={showActions} />
                                <SkeletonRow showActions={showActions} />
                            </>
                        ) : (
                            <>
                                {orders.map((order) => {
                                    const canApprove = Boolean(onApprove && order.status === "PLACED");
                                    const canPack = Boolean(onPack && order.status === "APPROVED");

                                    const meta = statusMeta(order.status);
                                    const StatusIcon = meta.icon;

                                    return (
                                        <motion.tr
                                            key={order.id}
                                            initial={reduce ? false : { opacity: 0, y: 8 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ duration: 0.22 }}
                                            role={rowClickable ? "button" : undefined}
                                            tabIndex={rowClickable ? 0 : undefined}
                                            onClick={() => rowClickable && onRowClick?.(order)}
                                            onKeyDown={(e) => {
                                                if (!rowClickable) return;
                                                if (e.key === "Enter" || e.key === " ") {
                                                    e.preventDefault();
                                                    onRowClick?.(order);
                                                }
                                            }}
                                            className={cx(
                                                "group transition-colors",
                                                rowClickable && "cursor-pointer hover:bg-white/[0.06]",
                                                rowClickable && "focus-within:bg-white/[0.06] focus-within:outline-none"
                                            )}
                                        >
                                            <td className="px-4 py-3 sm:px-5">
                                                <div className="flex items-center gap-3">
                                                    <div className="grid h-9 w-9 place-items-center rounded-2xl border border-white/10 bg-white/5">
                                                        <Hash className="h-4 w-4 text-white/70" />
                                                    </div>

                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-2">
                                                            <div className="truncate font-semibold text-white">{compactId(order.id)}</div>
                                                            {rowClickable ? (
                                                                <ChevronRight className="h-4 w-4 text-white/35 opacity-0 transition group-hover:opacity-100" />
                                                            ) : null}
                                                        </div>
                                                        <div className="mt-0.5 truncate text-xs text-white/55">
                                                            <span className="sm:hidden">ID: </span>
                                                            <span className="hidden sm:inline">{order.id}</span>
                                                            <span className="sm:hidden">{order.id}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="px-4 py-3 sm:px-5">
                                                <div className="flex items-center gap-2">
                                                    <StatusBadge status={order.status} />
                                                    <StatusIcon className="hidden h-4 w-4 text-white/45 sm:inline-block" />
                                                </div>
                                            </td>

                                            <td className="px-4 py-3 sm:px-5 text-right">
                                                <div className="inline-flex items-center justify-end gap-2">
                                                    <CircleDollarSign className="h-4 w-4 text-white/45" />
                                                    <span className="font-semibold text-white">{formatMoney(order.total)}</span>
                                                </div>
                                            </td>

                                            {showActions && (
                                                <td className="px-4 py-3 sm:px-5 text-right">
                                                    <div className="flex justify-end gap-2">
                                                        {canApprove && (
                                                            <motion.button
                                                                whileTap={{ scale: 0.98 }}
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    if (order.id) onApprove?.(order.id);
                                                                }}
                                                                className={cx(
                                                                    "inline-flex items-center justify-center gap-2 rounded-2xl px-3 py-2 text-xs font-semibold",
                                                                    "bg-white text-black shadow-sm hover:bg-white/90",
                                                                    "focus:outline-none focus:ring-2 focus:ring-white/20",
                                                                    "transition motion-reduce:transition-none"
                                                                )}
                                                            >
                                                                <BadgeCheck className="h-4 w-4" />
                                                                Approve
                                                            </motion.button>
                                                        )}

                                                        {canPack && (
                                                            <motion.button
                                                                whileTap={{ scale: 0.98 }}
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    if (order.id) onPack?.(order.id);
                                                                }}
                                                                className={cx(
                                                                    "inline-flex items-center justify-center gap-2 rounded-2xl px-3 py-2 text-xs font-semibold",
                                                                    "border border-white/10 bg-white/5 text-white shadow-sm hover:bg-white/10",
                                                                    "focus:outline-none focus:ring-2 focus:ring-white/15",
                                                                    "transition motion-reduce:transition-none"
                                                                )}
                                                            >
                                                                <PackageCheck className="h-4 w-4" />
                                                                Pack
                                                            </motion.button>
                                                        )}

                                                        {!canApprove && !canPack ? (
                                                            <span className="inline-flex items-center gap-2 rounded-2xl border border-transparent px-3 py-2 text-xs font-medium text-white/35">
                                  —
                                </span>
                                                        ) : null}
                                                    </div>
                                                </td>
                                            )}
                                        </motion.tr>
                                    );
                                })}

                                {orders.length === 0 && !error && (
                                    <tr>
                                        <td colSpan={showActions ? 4 : 3} className="px-4 py-10 sm:px-5">
                                            <div className="flex flex-col items-center justify-center text-center">
                                                <div className="rounded-3xl border border-dashed border-white/15 bg-white/[0.05] px-6 py-6">
                                                    <div className="flex items-center justify-center gap-2 text-sm font-semibold text-white">
                                                        <Sparkles className="h-4 w-4 text-white/70" />
                                                        Nothing here yet
                                                    </div>
                                                    <div className="mt-1 max-w-md text-sm text-white/70">{emptyText}</div>
                                                </div>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </>
                        )}
                        </tbody>
                    </table>
                </div>

                {/* Mobile hint */}
                <div className="flex items-center justify-between gap-2 border-t border-white/10 px-4 py-3 text-xs text-white/60 sm:hidden">
                    <span>Swipe horizontally to see more</span>
                    {rowClickable ? <span className="font-medium text-white/80">Tap row</span> : null}
                </div>
            </div>
        </div>
    );
}