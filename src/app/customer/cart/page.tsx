// src/app/customer/cart/page.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";

import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
    ShoppingCart,
    Trash2,
    ChevronRight,
    Plus,
    Minus,
    ShieldCheck,
    Package,
    MapPin,
    ArrowLeft,
} from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";
import { auth } from "@/lib/firebase";
import { getUserDoc } from "@/services/users.service";
import type { CartItem } from "@/types";

const CART_KEY = "isdn_cart";

/* ---------------- Helpers ---------------- */

function readCart(): CartItem[] {
    if (typeof window === "undefined") return [];
    try {
        const raw = localStorage.getItem(CART_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? (parsed as CartItem[]) : [];
    } catch {
        return [];
    }
}

function writeCart(items: CartItem[]) {
    if (typeof window === "undefined") return;
    localStorage.setItem(CART_KEY, JSON.stringify(items));
}

function money(n: number) {
    return `LKR ${Number(n || 0).toFixed(2)}`;
}

function calcTotal(items: CartItem[]) {
    return items.reduce((sum, it) => sum + Number(it.unitPrice) * Number(it.qty), 0);
}

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function pluralize(n: number, singular: string, plural?: string) {
    const p = plural ?? `${singular}s`;
    return n === 1 ? singular : p;
}

/* ---------------- Motion ---------------- */

const fadeUp = {
    hidden: { opacity: 0, y: 14, filter: "blur(6px)" },
    show: { opacity: 1, y: 0, filter: "blur(0px)" },
};

const stagger = {
    hidden: {},
    show: { transition: { staggerChildren: 0.06, delayChildren: 0.02 } },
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

function SkeletonRow() {
    return (
        <GlassCard className="p-4">
            <div className="flex items-center justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-2">
                    <div className="h-4 w-1/2 rounded bg-white/10" />
                    <div className="h-3 w-1/3 rounded bg-white/10" />
                </div>
                <div className="h-10 w-28 rounded-2xl bg-white/10" />
                <div className="h-10 w-24 rounded-2xl bg-white/10" />
            </div>
            <div className="relative mt-3 h-1 w-full overflow-hidden rounded-full bg-white/10">
                <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.6s_infinite] bg-gradient-to-r from-transparent via-white/10 to-transparent" />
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

function ErrorBanner({ message }: { message: string }) {
    return (
        <motion.div variants={fadeUp} className="mt-6">
            <GlassCard className="border-red-500/20 bg-red-500/10 p-5">
                <p className="text-sm font-semibold text-red-50">Checkout blocked</p>
                <p className="mt-1 text-sm text-red-100/80">{message}</p>
            </GlassCard>
        </motion.div>
    );
}

function ConfirmModal({
                          open,
                          title,
                          description,
                          confirmText = "Confirm",
                          cancelText = "Cancel",
                          danger = false,
                          onConfirm,
                          onClose,
                      }: {
    open: boolean;
    title: string;
    description?: string;
    confirmText?: string;
    cancelText?: string;
    danger?: boolean;
    onConfirm: () => void;
    onClose: () => void;
}) {
    return (
        <AnimatePresence>
            {open ? (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-[120] grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
                    role="dialog"
                    aria-modal="true"
                >
                    <motion.div
                        initial={{ opacity: 0, y: 16, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 16, scale: 0.98 }}
                        transition={{ type: "spring", stiffness: 320, damping: 28 }}
                        className="w-full max-w-lg overflow-hidden rounded-3xl border border-white/10 bg-[#070b14]/85 shadow-[0_40px_120px_-70px_rgba(0,0,0,0.9)]"
                    >
                        <div className="p-5 sm:p-6">
                            <div className="flex items-start justify-between gap-4">
                                <div>
                                    <p className="text-base font-semibold text-white/95">{title}</p>
                                    {description ? <p className="mt-1 text-sm text-white/60">{description}</p> : null}
                                </div>
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-white/[0.06] text-white/80 hover:bg-white/[0.10] transition"
                                    aria-label="Close"
                                >
                                    <Trash2 className="h-4 w-4 opacity-0" />
                                    <span className="sr-only">Close</span>
                                    <span aria-hidden className="text-lg leading-none">×</span>
                                </button>
                            </div>

                            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="inline-flex items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-2.5 text-sm font-semibold text-white/90 hover:bg-white/[0.10] transition"
                                >
                                    {cancelText}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        onConfirm();
                                        onClose();
                                    }}
                                    className={cx(
                                        "inline-flex items-center justify-center rounded-2xl border px-4 py-2.5 text-sm font-semibold transition",
                                        danger
                                            ? "border-red-500/30 bg-red-500/15 text-red-50 hover:bg-red-500/25"
                                            : "border-white/10 bg-cyan-500/90 text-slate-950 hover:bg-cyan-400"
                                    )}
                                >
                                    {confirmText}
                                </button>
                            </div>
                        </div>
                    </motion.div>
                </motion.div>
            ) : null}
        </AnimatePresence>
    );
}

/* ---------------- Page ---------------- */

export default function CustomerCartPage() {
    const router = useRouter();

    const [uid, setUid] = React.useState<string | null>(null);
    const [rdcId, setRdcId] = React.useState<string>("west");
    const [items, setItems] = React.useState<CartItem[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState<string | null>(null);

    const [confirmClear, setConfirmClear] = React.useState(false);
    const [confirmRemove, setConfirmRemove] = React.useState<{ open: boolean; productId?: string; name?: string }>({
        open: false,
    });

    React.useEffect(() => {
        const unsub = onAuthStateChanged(auth, async (u) => {
            setUid(u?.uid ?? null);
            setLoading(false);

            if (u) {
                const doc = await getUserDoc(u.uid);
                if (doc?.rdcId) setRdcId(doc.rdcId);
            }
        });
        return () => unsub();
    }, []);

    React.useEffect(() => {
        setItems(readCart());
    }, []);

    const syncCart = (next: CartItem[]) => {
        setItems(next);
        writeCart(next);
    };

    const inc = (productId: string) => {
        const next = items.map((it) => (it.productId === productId ? { ...it, qty: it.qty + 1 } : it));
        syncCart(next);
    };

    const dec = (productId: string) => {
        const next = items
            .map((it) => (it.productId === productId ? { ...it, qty: Math.max(1, it.qty - 1) } : it))
            .filter((it) => it.qty > 0);
        syncCart(next);
    };

    const remove = (productId: string) => {
        const next = items.filter((it) => it.productId !== productId);
        syncCart(next);
    };

    const clear = () => {
        syncCart([]);
    };

    const goToCheckout = () => {
        setError(null);

        if (!uid) {
            setError("Not authenticated.");
            toast.error("Please sign in again.");
            return;
        }

        if (!items.length) {
            setError("Your cart is empty.");
            toast.message("Your cart is empty");
            return;
        }

        toast.success("Proceeding to checkout…");
        router.push("/customer/checkout");
    };

    const total = calcTotal(items);
    const itemCount = items.reduce((sum, it) => sum + (Number(it.qty) || 0), 0);

    return (
        <ProtectedRoute allowRoles={["customer"]}>
            <ConfirmModal
                open={confirmClear}
                title="Clear cart?"
                description="This will remove all items from your cart. You can add them again later."
                confirmText="Clear cart"
                cancelText="Keep items"
                danger
                onConfirm={() => {
                    clear();
                    toast.success("Cart cleared");
                }}
                onClose={() => setConfirmClear(false)}
            />

            <ConfirmModal
                open={confirmRemove.open}
                title="Remove item?"
                description={confirmRemove.name ? `Remove “${confirmRemove.name}” from your cart?` : "Remove this item from your cart?"}
                confirmText="Remove"
                cancelText="Cancel"
                danger
                onConfirm={() => {
                    if (confirmRemove.productId) remove(confirmRemove.productId);
                    toast.success("Item removed");
                }}
                onClose={() => setConfirmRemove({ open: false })}
            />

            <motion.div initial="hidden" animate="show" variants={stagger} className="mx-auto w-full max-w-6xl">
                {/* Header */}
                <motion.div variants={fadeUp}>
                    <GlassCard className="p-6 sm:p-7">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                            <div className="space-y-2">
                                <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs text-white/70">
                                    <Package className="h-3.5 w-3.5" />
                                    Customer • Cart
                                </div>

                                <div className="flex items-center gap-3">
                                    <div className="grid h-11 w-11 place-items-center rounded-3xl border border-white/10 bg-white/[0.06] text-white/85 shadow-[0_20px_60px_-40px_rgba(0,0,0,0.6)] backdrop-blur">
                                        <ShoppingCart className="h-5 w-5" />
                                    </div>

                                    <div>
                                        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">Cart</h1>
                                        <p className="mt-1 text-sm text-white/60">Review items before checkout.</p>
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 text-xs text-white/55">
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5">
                    <ShoppingCart className="h-3.5 w-3.5 text-white/70" />
                    <span className="font-medium text-white/85">
                      {itemCount} {pluralize(itemCount, "item")}
                    </span>
                  </span>

                                    <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 capitalize">
                    <MapPin className="h-3.5 w-3.5 text-white/70" />
                    RDC <span className="font-medium text-white/85">{rdcId}</span>
                  </span>

                                    <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-white/70" />
                    Secure checkout
                  </span>
                                </div>
                            </div>

                            <div className="flex flex-wrap gap-2">
                                <Link
                                    href="/customer/products"
                                    className={cx(
                                        "inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold",
                                        "border-white/10 bg-white/[0.06] text-white/90 hover:bg-white/[0.10]",
                                        "transition motion-reduce:transition-none"
                                    )}
                                >
                                    <ArrowLeft className="h-4 w-4" />
                                    Continue shopping
                                </Link>

                                <button
                                    className={cx(
                                        "inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold",
                                        "border-white/10 bg-white/[0.06] text-white/90 hover:bg-white/[0.10]",
                                        "transition motion-reduce:transition-none",
                                        !items.length && "cursor-not-allowed opacity-50 hover:bg-white/[0.06]"
                                    )}
                                    onClick={() => setConfirmClear(true)}
                                    disabled={!items.length}
                                    type="button"
                                    aria-disabled={!items.length}
                                >
                                    <Trash2 className="h-4 w-4" />
                                    Clear
                                </button>
                            </div>
                        </div>
                    </GlassCard>
                </motion.div>

                {loading ? (
                    <motion.div variants={fadeUp} className="mt-6 grid gap-3">
                        <SkeletonRow />
                        <SkeletonRow />
                        <SkeletonRow />
                    </motion.div>
                ) : null}

                {error ? <ErrorBanner message={error} /> : null}

                <div className="mt-6 grid gap-4 lg:grid-cols-3">
                    {/* Items */}
                    <div className="lg:col-span-2">
                        <GlassCard className="p-5">
                            <div className="flex items-center justify-between gap-3">
                                <div>
                                    <h2 className="text-base font-semibold text-white/90">Items</h2>
                                    <p className="mt-1 text-sm text-white/55">Adjust quantities or remove items.</p>
                                </div>
                                <div className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-xs font-semibold text-white/85">
                                    {itemCount} {pluralize(itemCount, "item")}
                                </div>
                            </div>

                            {!items.length ? (
                                <div className="mt-4 rounded-3xl border border-white/10 bg-white/[0.05] p-6 text-sm text-white/70">
                                    <p className="font-semibold text-white/90">Your cart is empty.</p>
                                    <p className="mt-1 text-white/55">Browse products and add items to proceed.</p>
                                    <Link
                                        href="/customer/products"
                                        className="mt-4 inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-2.5 text-sm font-semibold text-white/90 hover:bg-white/[0.10] transition"
                                    >
                                        Browse products <ChevronRight className="h-4 w-4" />
                                    </Link>
                                </div>
                            ) : (
                                <motion.div variants={stagger} className="mt-4 space-y-3">
                                    <AnimatePresence initial={false}>
                                        {items.map((it) => {
                                            const canDec = it.qty > 1;
                                            const lineTotal = Number(it.unitPrice) * Number(it.qty);

                                            return (
                                                <motion.div
                                                    key={it.productId}
                                                    variants={fadeUp}
                                                    layout
                                                    exit={{ opacity: 0, y: 12, filter: "blur(6px)" }}
                                                    transition={{ type: "spring", stiffness: 320, damping: 28 }}
                                                    className={cx(
                                                        "rounded-3xl border border-white/10 bg-white/[0.05] p-4",
                                                        "shadow-[0_18px_60px_-55px_rgba(0,0,0,0.8)]",
                                                        "transition-colors motion-reduce:transition-none hover:bg-white/[0.07]"
                                                    )}
                                                >
                                                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                                        {/* Left */}
                                                        <div className="min-w-0">
                                                            <p className="truncate text-sm font-semibold text-white/90">{it.name}</p>
                                                            <p className="mt-1 text-xs text-white/55">
                                                                Unit price:{" "}
                                                                <span className="font-medium text-white/80">{money(it.unitPrice)}</span>
                                                            </p>
                                                        </div>

                                                        {/* Controls + totals */}
                                                        <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                                                            <div className="inline-flex items-center rounded-2xl border border-white/10 bg-black/20 p-1 backdrop-blur">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => dec(it.productId)}
                                                                    disabled={!canDec}
                                                                    className={cx(
                                                                        "grid h-10 w-10 place-items-center rounded-xl text-sm font-semibold",
                                                                        "text-white/90 hover:bg-white/[0.06]",
                                                                        "transition-colors motion-reduce:transition-none",
                                                                        !canDec && "cursor-not-allowed opacity-50 hover:bg-transparent"
                                                                    )}
                                                                    aria-label="Decrease quantity"
                                                                >
                                                                    <Minus className="h-4 w-4" />
                                                                </button>

                                                                <motion.div
                                                                    key={it.qty}
                                                                    initial={{ scale: 0.92, opacity: 0 }}
                                                                    animate={{ scale: 1, opacity: 1 }}
                                                                    className="min-w-[46px] px-2 text-center text-sm font-semibold text-white/90"
                                                                >
                                                                    {it.qty}
                                                                </motion.div>

                                                                <button
                                                                    type="button"
                                                                    onClick={() => inc(it.productId)}
                                                                    className={cx(
                                                                        "grid h-10 w-10 place-items-center rounded-xl text-sm font-semibold",
                                                                        "text-white/90 hover:bg-white/[0.06]",
                                                                        "transition-colors motion-reduce:transition-none"
                                                                    )}
                                                                    aria-label="Increase quantity"
                                                                >
                                                                    <Plus className="h-4 w-4" />
                                                                </button>
                                                            </div>

                                                            <div className="text-right">
                                                                <p className="text-[11px] uppercase tracking-wide text-white/45">Line total</p>
                                                                <p className="text-sm font-semibold text-white/90">{money(lineTotal)}</p>
                                                            </div>

                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setConfirmRemove({ open: true, productId: it.productId, name: it.name })
                                                                }
                                                                className={cx(
                                                                    "inline-flex items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-sm font-semibold",
                                                                    "border-white/10 bg-white/[0.06] text-white/90 hover:bg-white/[0.10]",
                                                                    "transition-colors motion-reduce:transition-none"
                                                                )}
                                                            >
                                                                <Trash2 className="h-4 w-4" />
                                                                Remove
                                                            </button>
                                                        </div>
                                                    </div>
                                                </motion.div>
                                            );
                                        })}
                                    </AnimatePresence>
                                </motion.div>
                            )}
                        </GlassCard>
                    </div>

                    {/* Summary */}
                    <div className="lg:col-span-1">
                        <div className="sticky top-4">
                            <GlassCard className="p-5">
                                <h2 className="text-base font-semibold text-white/90">Summary</h2>
                                <p className="mt-1 text-sm text-white/55">Order breakdown before checkout.</p>

                                <div className="mt-4 space-y-3 text-sm">
                                    <div className="flex items-center justify-between">
                                        <span className="text-white/60">Items</span>
                                        <span className="font-medium text-white/90">
                      {itemCount} {pluralize(itemCount, "item")}
                    </span>
                                    </div>

                                    <div className="flex items-center justify-between">
                                        <span className="text-white/60">RDC</span>
                                        <span className="font-medium text-white/90 capitalize">{rdcId}</span>
                                    </div>

                                    <div className="h-px bg-white/10" />

                                    <div className="flex items-center justify-between">
                                        <span className="text-white/70">Subtotal</span>
                                        <span className="font-medium text-white/90">{money(total)}</span>
                                    </div>

                                    <div className="flex items-center justify-between">
                                        <span className="text-white/50">Delivery</span>
                                        <span className="text-white/50">Calculated at checkout</span>
                                    </div>

                                    <div className="flex items-center justify-between">
                                        <span className="text-white/50">Taxes</span>
                                        <span className="text-white/50">Included</span>
                                    </div>

                                    <div className="h-px bg-white/10" />

                                    <div className="flex items-center justify-between">
                                        <span className="text-white/90">Total</span>
                                        <span className="text-base font-semibold text-white">{money(total)}</span>
                                    </div>
                                </div>

                                <motion.button
                                    type="button"
                                    whileTap={{ scale: 0.985 }}
                                    className={cx(
                                        "mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold",
                                        "bg-cyan-500/90 text-slate-950 hover:bg-cyan-400",
                                        "border border-white/10 shadow-[0_12px_30px_-18px_rgba(34,211,238,0.9)]",
                                        "transition motion-reduce:transition-none",
                                        !items.length && "cursor-not-allowed opacity-50 hover:bg-cyan-500/90"
                                    )}
                                    onClick={goToCheckout}
                                    disabled={!items.length}
                                >
                                    Proceed to Checkout <ChevronRight className="h-4 w-4" />
                                </motion.button>

                                <p className="mt-3 text-xs text-white/45">
                                    You’ll confirm delivery and payment details on the next step.
                                </p>
                            </GlassCard>
                        </div>
                    </div>
                </div>
            </motion.div>
        </ProtectedRoute>
    );
}