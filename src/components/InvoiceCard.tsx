// src/components/InvoiceCard.tsx
"use client";

import * as React from "react";
import type { Order } from "@/types";
import { motion, useReducedMotion } from "framer-motion";
import {
    Receipt,
    Hash,
    Package,
    CreditCard,
    Landmark,
    Banknote,
    CheckCircle2,
    Clock,
    XCircle,
    BadgeCheck,
    Printer,
    ShieldCheck,
} from "lucide-react";

type Payment = {
    id?: string;
    orderId: string;
    method: string;
    status: string;
    amount: number;
};

type Props = {
    order: Order;
    payment: Payment | null;
};

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function formatMoney(value: number) {
    return `LKR ${Number(value || 0).toFixed(2)}`;
}

function formatDateTime(input: any) {
    // Handles Firestore Timestamp, Date, ISO string, or undefined (best-effort)
    try {
        if (!input) return "";
        const d =
            typeof input?.toDate === "function"
                ? input.toDate()
                : input instanceof Date
                    ? input
                    : new Date(input);
        if (Number.isNaN(d.getTime())) return "";
        return d.toLocaleString();
    } catch {
        return "";
    }
}

function statusTone(status?: string) {
    const s = String(status || "").toUpperCase();
    if (s.includes("DELIVERED") || s.includes("PAID") || s.includes("APPROVED"))
        return "success";
    if (s.includes("PENDING") || s.includes("PLACED") || s.includes("PACKED"))
        return "warning";
    if (s.includes("CANCEL") || s.includes("FAILED"))
        return "danger";
    return "default";
}

function toneClasses(tone: "default" | "success" | "warning" | "danger") {
    switch (tone) {
        case "success":
            return {
                pill: "bg-emerald-500/10 text-emerald-200 ring-emerald-400/20",
                glow: "from-emerald-500/12 via-emerald-400/6 to-transparent",
                icon: "text-emerald-200",
            };
        case "warning":
            return {
                pill: "bg-amber-500/10 text-amber-200 ring-amber-400/20",
                glow: "from-amber-500/12 via-amber-400/6 to-transparent",
                icon: "text-amber-200",
            };
        case "danger":
            return {
                pill: "bg-rose-500/10 text-rose-200 ring-rose-400/20",
                glow: "from-rose-500/12 via-rose-400/6 to-transparent",
                icon: "text-rose-200",
            };
        default:
            return {
                pill: "bg-white/10 text-white/80 ring-white/15",
                glow: "from-white/12 via-white/6 to-transparent",
                icon: "text-white/80",
            };
    }
}

function statusIcon(status?: string) {
    const s = String(status || "").toUpperCase();
    if (s.includes("DELIVERED") || s.includes("PAID")) return CheckCircle2;
    if (s.includes("CANCEL") || s.includes("FAILED")) return XCircle;
    if (s.includes("PENDING") || s.includes("PLACED")) return Clock;
    return BadgeCheck;
}

function methodIcon(method?: string) {
    const m = String(method || "").toUpperCase();
    if (m.includes("CARD")) return CreditCard;
    if (m.includes("BANK")) return Landmark;
    if (m.includes("CASH")) return Banknote;
    return ShieldCheck;
}

export default function InvoiceCard({ order, payment }: Props) {
    const reduceMotion = useReducedMotion();

    const orderTone = toneClasses(statusTone(order?.status));
    const payTone = toneClasses(statusTone(payment?.status));

    const OrderStatusIcon = statusIcon(order?.status);
    const PayStatusIcon = statusIcon(payment?.status);
    const PayMethodIcon = methodIcon(payment?.method);

    const createdAt = formatDateTime((order as any)?.createdAt);
    const updatedAt = formatDateTime((order as any)?.updatedAt);

    return (
        <motion.section
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
            className={cx(
                "relative overflow-hidden rounded-2xl",
                "border border-white/10 bg-white/[0.04] backdrop-blur-xl",
                "shadow-[0_12px_40px_-22px_rgba(0,0,0,0.65)]",
                // print
                "print:bg-white print:text-black print:shadow-none print:border print:border-gray-300 print:backdrop-blur-none"
            )}
        >
            {/* Glow wash (screen only) */}
            <div
                aria-hidden
                className={cx(
                    "pointer-events-none absolute -inset-10 opacity-90 print:hidden",
                    "bg-gradient-to-br",
                    orderTone.glow
                )}
            />

            {/* Subtle grid */}
            <div
                aria-hidden
                className="pointer-events-none absolute inset-0 opacity-[0.06] print:hidden"
                style={{
                    backgroundImage:
                        "linear-gradient(to right, rgba(255,255,255,.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,.35) 1px, transparent 1px)",
                    backgroundSize: "22px 22px",
                }}
            />

            <div className="relative p-6 sm:p-7">
                {/* Header */}
                <div className="flex flex-col gap-4 border-b border-white/10 pb-5 print:border-gray-200 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-3">
            <span
                className={cx(
                    "inline-flex h-11 w-11 items-center justify-center rounded-2xl",
                    "bg-white/10 ring-1 ring-white/15",
                    "shadow-[inset_0_1px_0_rgba(255,255,255,0.10)]",
                    "print:bg-gray-100 print:ring-gray-200"
                )}
            >
              <Receipt className={cx("h-5 w-5", orderTone.icon, "print:text-gray-900")} />
            </span>

                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h2 className="text-xl font-semibold tracking-tight text-white print:text-gray-900">
                                    Invoice
                                </h2>

                                <span
                                    className={cx(
                                        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1",
                                        orderTone.pill,
                                        "print:bg-gray-100 print:text-gray-800 print:ring-gray-200"
                                    )}
                                >
                  <OrderStatusIcon className="h-3.5 w-3.5" />
                                    {order.status}
                </span>

                                {payment ? (
                                    <span
                                        className={cx(
                                            "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1",
                                            payTone.pill,
                                            "print:bg-gray-100 print:text-gray-800 print:ring-gray-200"
                                        )}
                                    >
                    <PayStatusIcon className="h-3.5 w-3.5" />
                    Payment {payment.status}
                  </span>
                                ) : (
                                    <span
                                        className={cx(
                                            "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1",
                                            "bg-white/6 text-white/70 ring-white/10",
                                            "print:bg-gray-100 print:text-gray-700 print:ring-gray-200"
                                        )}
                                    >
                    <Clock className="h-3.5 w-3.5" />
                    Payment not recorded
                  </span>
                                )}
                            </div>

                            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/60 print:text-gray-700">
                <span className="inline-flex items-center gap-1">
                  <Hash className="h-3.5 w-3.5" />
                  <span className="font-medium text-white/80 print:text-gray-900">
                    {order.id}
                  </span>
                </span>

                                {createdAt ? <span>Created: {createdAt}</span> : null}
                                {updatedAt ? <span>Updated: {updatedAt}</span> : null}
                            </div>
                        </div>
                    </div>

                    {/* Actions (screen only) */}
                    <div className="flex items-center gap-2 print:hidden sm:justify-end">
                        <motion.button
                            type="button"
                            whileHover={reduceMotion ? undefined : { y: -1 }}
                            whileTap={reduceMotion ? undefined : { scale: 0.99 }}
                            onClick={() => window.print()}
                            className={cx(
                                "inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium",
                                "bg-white/10 text-white ring-1 ring-white/15",
                                "shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]",
                                "transition hover:bg-white/14 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/40"
                            )}
                        >
                            <Printer className="h-4 w-4" />
                            Print
                        </motion.button>
                    </div>
                </div>

                {/* Items */}
                <div className="mt-6">
                    <div className="mb-3 flex items-center justify-between">
                        <h3 className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-white/70 print:text-gray-700">
                            <Package className="h-4 w-4" />
                            Items
                        </h3>

                        <span className="text-xs text-white/55 print:text-gray-600">
              {order.items?.length ?? 0} item(s)
            </span>
                    </div>

                    <div
                        className={cx(
                            "overflow-hidden rounded-xl border border-white/10",
                            "bg-white/[0.03]",
                            "print:border-gray-200 print:bg-white"
                        )}
                    >
                        <div className="max-h-[420px] overflow-auto">
                            <table className="min-w-full text-sm">
                                <thead className="sticky top-0 z-10 bg-black/20 backdrop-blur print:bg-gray-50">
                                <tr className="text-left text-xs uppercase tracking-wide text-white/60 print:text-gray-600">
                                    <th className="px-4 py-3 font-semibold">Item</th>
                                    <th className="px-4 py-3 font-semibold">Qty</th>
                                    <th className="px-4 py-3 font-semibold">Unit</th>
                                    <th className="px-4 py-3 text-right font-semibold">Line total</th>
                                </tr>
                                </thead>

                                <tbody className="divide-y divide-white/10 print:divide-gray-200">
                                {order.items.map((item, idx) => (
                                    <motion.tr
                                        key={`${item.productId ?? item.name}-${idx}`}
                                        initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                                        animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                                        transition={{ delay: reduceMotion ? 0 : 0.03 * idx }}
                                        className="text-white/85 print:text-gray-900"
                                    >
                                        <td className="px-4 py-3">
                                            <div className="font-medium">{item.name}</div>
                                            <div className="mt-0.5 text-xs text-white/55 print:text-gray-600">
                                                Product:{" "}
                                                <span className="font-medium text-white/70 print:text-gray-800">
                            {item.productId ?? "—"}
                          </span>
                                            </div>
                                        </td>

                                        <td className="px-4 py-3 text-white/75 print:text-gray-800">
                                            {item.qty}
                                        </td>

                                        <td className="px-4 py-3 text-white/75 print:text-gray-800">
                                            {formatMoney(item.unitPrice)}
                                        </td>

                                        <td className="px-4 py-3 text-right font-semibold text-white print:text-gray-900">
                                            {formatMoney(item.qty * item.unitPrice)}
                                        </td>
                                    </motion.tr>
                                ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Totals */}
                        <div className="border-t border-white/10 px-4 py-4 print:border-gray-200">
                            <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-white/80 print:text-gray-800">
                  Total
                </span>
                                <span className="text-lg font-bold tracking-tight text-cyan-200 print:text-blue-700">
                  {formatMoney(order.total)}
                </span>
                            </div>

                            {payment && typeof payment.amount === "number" ? (
                                <div className="mt-1 flex items-center justify-between text-xs text-white/55 print:text-gray-600">
                                    <span>Paid amount</span>
                                    <span className="font-medium text-white/70 print:text-gray-800">
                    {formatMoney(payment.amount)}
                  </span>
                                </div>
                            ) : null}
                        </div>
                    </div>
                </div>

                {/* Payment details */}
                <div
                    className={cx(
                        "mt-6 grid gap-3 sm:grid-cols-2",
                        "print:mt-5"
                    )}
                >
                    <div
                        className={cx(
                            "rounded-xl border border-white/10 bg-white/[0.03] p-4",
                            "print:border-gray-200 print:bg-white"
                        )}
                    >
                        <div className="flex items-center gap-2 text-sm font-semibold text-white/85 print:text-gray-900">
                            <ShieldCheck className="h-4 w-4 text-white/70 print:text-gray-700" />
                            Order Summary
                        </div>
                        <div className="mt-3 space-y-2 text-sm">
                            <div className="flex items-center justify-between text-white/70 print:text-gray-700">
                                <span>Status</span>
                                <span
                                    className={cx(
                                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1",
                                        orderTone.pill,
                                        "print:bg-gray-100 print:text-gray-800 print:ring-gray-200"
                                    )}
                                >
                  <OrderStatusIcon className="h-3.5 w-3.5" />
                                    {order.status}
                </span>
                            </div>
                            <div className="flex items-center justify-between text-white/70 print:text-gray-700">
                                <span>Items</span>
                                <span className="font-medium text-white/85 print:text-gray-900">
                  {order.items?.length ?? 0}
                </span>
                            </div>
                            <div className="flex items-center justify-between text-white/70 print:text-gray-700">
                                <span>Total</span>
                                <span className="font-semibold text-white print:text-gray-900">
                  {formatMoney(order.total)}
                </span>
                            </div>
                        </div>
                    </div>

                    <div
                        className={cx(
                            "rounded-xl border border-white/10 bg-white/[0.03] p-4",
                            "print:border-gray-200 print:bg-white"
                        )}
                    >
                        <div className="flex items-center gap-2 text-sm font-semibold text-white/85 print:text-gray-900">
                            <Receipt className="h-4 w-4 text-white/70 print:text-gray-700" />
                            Payment Details
                        </div>

                        {payment ? (
                            <div className="mt-3 space-y-2 text-sm">
                                <div className="flex items-center justify-between text-white/70 print:text-gray-700">
                  <span className="inline-flex items-center gap-2">
                    <PayMethodIcon className="h-4 w-4 text-white/60 print:text-gray-600" />
                    Method
                  </span>
                                    <span className="font-medium text-white/85 print:text-gray-900">
                    {payment.method}
                  </span>
                                </div>

                                <div className="flex items-center justify-between text-white/70 print:text-gray-700">
                  <span className="inline-flex items-center gap-2">
                    <PayStatusIcon className="h-4 w-4 text-white/60 print:text-gray-600" />
                    Status
                  </span>
                                    <span
                                        className={cx(
                                            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1",
                                            payTone.pill,
                                            "print:bg-gray-100 print:text-gray-800 print:ring-gray-200"
                                        )}
                                    >
                    <PayStatusIcon className="h-3.5 w-3.5" />
                                        {payment.status}
                  </span>
                                </div>

                                <div className="flex items-center justify-between text-white/70 print:text-gray-700">
                                    <span>Amount</span>
                                    <span className="font-semibold text-white print:text-gray-900">
                    {formatMoney(payment.amount)}
                  </span>
                                </div>
                            </div>
                        ) : (
                            <div className="mt-3 rounded-lg border border-white/10 bg-white/5 p-3 text-sm text-white/65 print:border-gray-200 print:bg-gray-50 print:text-gray-700">
                                No payment record found for this order yet.
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer note */}
                <div className="mt-6 flex items-center justify-between gap-3 text-xs text-white/45 print:text-gray-600">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-white/40 print:text-gray-500" />
            ISDN • Invoice generated from order data
          </span>
                    <span className="hidden sm:inline">Thank you for your business.</span>
                </div>
            </div>
        </motion.section>
    );
}