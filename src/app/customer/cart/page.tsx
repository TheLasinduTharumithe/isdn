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
    CreditCard,
    Store,
    BadgeCheck,
    Image as ImageIcon,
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

function initials(name?: string) {
    const parts = String(name ?? "")
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2);

    const a = parts[0]?.[0] ?? "P";
    const b = parts[1]?.[0] ?? "";
    return (a + b).toUpperCase();
}

function hasImage(src?: string) {
    if (!src) return false;
    return src.startsWith("data:image/") || src.startsWith("http://") || src.startsWith("https://");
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

function ProductThumb({
                          name,
                          imageUrl,
                      }: {
    name?: string;
    imageUrl?: string;
}) {
    const [imgError, setImgError] = React.useState(false);
    const showImg = hasImage(imageUrl) && !imgError;

    return (
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-3xl border border-white/10 bg-white/[0.05]">
            {showImg ? (
                <img
                    src={imageUrl}
                    alt={name || "Product image"}
                    className="h-full w-full object-cover"
                    onError={() => setImgError(true)}
                />
            ) : (
                <div className="grid h-full w-full place-items-center bg-white/[0.04] text-white/80">
                    {name ? (
                        <span className="text-sm font-semibold">{initials(name)}</span>
                    ) : (
                        <ImageIcon className="h-6 w-6 text-white/55" />
                    )}
                </div>
            )}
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
                                    {description ? (
                                        <p className="mt-1 text-sm text-white/60">{description}</p>
                                    ) : null}
                                </div>
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-white/[0.06] text-white/80 hover:bg-white/[0.10] transition"
                                    aria-label="Close"
                                >
                  <span aria-hidden className="text-lg leading-none">
                    ×
                  </span>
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
    const [confirmRemove, setConfirmRemove] = React.useState<{
        open: boolean;
        productId?: string;
        name?: string;
    }>({ open: false });

    React.useEffect(() => {
        if (!auth) {
            setUid(null);
            setLoading(false);
            return;
        }

        const unsub = onAuthStateChanged(auth, async (u) => {
            setUid(u?.uid ?? null);
            setLoading(false);

            if (u) {
                const docu = await getUserDoc(u.uid);
                if (docu?.rdcId) setRdcId(docu.rdcId);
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
        const next = items.map((it) =>
            it.productId === productId ? { ...it, qty: it.qty + 1 } : it
        );
        syncCart(next);
    };

    const dec = (productId: string) => {
        const next = items
            .map((it) =>
                it.productId === productId ? { ...it, qty: Math.max(1, it.qty - 1) } : it
            )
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
                description={
                    confirmRemove.name
                        ? `Remove “${confirmRemove.name}” from your cart?`
                        : "Remove this item from your cart?"
                }
                confirmText="Remove"
                cancelText="Cancel"
                danger
                onConfirm={() => {
                    if (confirmRemove.productId) remove(confirmRemove.productId);
                    toast.success("Item removed");
                }}
                onClose={() => setConfirmRemove({ open: false })}
            />

            <motion.div
                initial="hidden"
                animate="show"
                variants={stagger}
                className="mx-auto w-full max-w-6xl space-y-6"
            >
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
                                        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                                            Cart
                                        </h1>
                                        <p className="mt-1 text-sm text-white/60">
                                            Review products and place your order.
                                        </p>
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
                                        "border-white/10 bg-white/[0.06] text-white/90 hover:bg-white/[0.10]"
                                    )}
                                >
                                    <ArrowLeft className="h-4 w-4" />
                                    Add product
                                </Link>

                                <button
                                    className={cx(
                                        "inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold",
                                        "border-white/10 bg-white/[0.06] text-white/90 hover:bg-white/[0.10]",
                                        !items.length && "cursor-not-allowed opacity-50 hover:bg-white/[0.06]"
                                    )}
                                    onClick={() => setConfirmClear(true)}
                                    disabled={!items.length}
                                    type="button"
                                >
                                    <Trash2 className="h-4 w-4" />
                                    Clear
                                </button>
                            </div>
                        </div>
                    </GlassCard>
                </motion.div>

                {loading ? (
                    <motion.div variants={fadeUp} className="grid gap-3">
                        <SkeletonRow />
                        <SkeletonRow />
                        <SkeletonRow />
                    </motion.div>
                ) : null}

                {error ? <ErrorBanner message={error} /> : null}

                {!loading && (
                    <div className="grid gap-6 lg:grid-cols-[1.6fr_0.9fr]">
                        <motion.div variants={fadeUp} className="space-y-4">
                            {!items.length ? (
                                <GlassCard className="p-8 text-center">
                                    <div className="mx-auto grid h-16 w-16 place-items-center rounded-3xl border border-white/10 bg-white/[0.05] text-white/75">
                                        <ShoppingCart className="h-7 w-7" />
                                    </div>
                                    <h2 className="mt-4 text-xl font-semibold text-white">Your cart is empty</h2>
                                    <p className="mt-2 text-sm text-white/60">
                                        Add products to your cart, then place your order.
                                    </p>
                                    <Link
                                        href="/customer/products"
                                        className="mt-5 inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-cyan-500/90 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-400 transition"
                                    >
                                        <Plus className="h-4 w-4" />
                                        Add product
                                    </Link>
                                </GlassCard>
                            ) : (
                                items.map((item, index) => (
                                    <motion.div
                                        key={item.productId}
                                        variants={fadeUp}
                                        transition={{ delay: index * 0.03 }}
                                    >
                                        <GlassCard className="p-4 sm:p-5">
                                            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                                <div className="flex min-w-0 items-center gap-4">
                                                    <ProductThumb name={item.name} imageUrl={item.imageUrl} />

                                                    <div className="min-w-0">
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <h3 className="truncate text-base font-semibold text-white">
                                                                {item.name}
                                                            </h3>
                                                            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[11px] text-white/60">
                                <Store className="h-3.5 w-3.5" />
                                Product
                              </span>
                                                        </div>

                                                        <p className="mt-1 text-sm text-white/55">
                                                            Unit price:{" "}
                                                            <span className="font-medium text-white/85">
                                {money(item.unitPrice)}
                              </span>
                                                        </p>
                                                        <p className="mt-1 text-sm text-white/55">
                                                            Line total:{" "}
                                                            <span className="font-semibold text-cyan-200">
                                {money(Number(item.unitPrice) * Number(item.qty))}
                              </span>
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="flex flex-wrap items-center gap-3">
                                                    <div className="inline-flex items-center rounded-2xl border border-white/10 bg-white/[0.05] p-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => dec(item.productId)}
                                                            className="grid h-10 w-10 place-items-center rounded-xl text-white/80 hover:bg-white/[0.08]"
                                                        >
                                                            <Minus className="h-4 w-4" />
                                                        </button>

                                                        <div className="min-w-[48px] text-center text-sm font-semibold text-white">
                                                            {item.qty}
                                                        </div>

                                                        <button
                                                            type="button"
                                                            onClick={() => inc(item.productId)}
                                                            className="grid h-10 w-10 place-items-center rounded-xl text-white/80 hover:bg-white/[0.08]"
                                                        >
                                                            <Plus className="h-4 w-4" />
                                                        </button>
                                                    </div>

                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setConfirmRemove({
                                                                open: true,
                                                                productId: item.productId,
                                                                name: item.name,
                                                            })
                                                        }
                                                        className="inline-flex items-center justify-center gap-2 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-2.5 text-sm font-semibold text-red-100 hover:bg-red-500/20 transition"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                        Remove
                                                    </button>
                                                </div>
                                            </div>
                                        </GlassCard>
                                    </motion.div>
                                ))
                            )}
                        </motion.div>

                        <motion.div variants={fadeUp}>
                            <GlassCard className="sticky top-24 p-5 sm:p-6">
                                <div className="flex items-center gap-3">
                                    <div className="grid h-11 w-11 place-items-center rounded-3xl border border-white/10 bg-white/[0.06] text-white/85">
                                        <CreditCard className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <h2 className="text-lg font-semibold text-white">Order Summary</h2>
                                        <p className="text-sm text-white/55">Ready to place your order</p>
                                    </div>
                                </div>

                                <div className="mt-5 space-y-3">
                                    <div className="flex items-center justify-between text-sm text-white/65">
                                        <span>Items</span>
                                        <span className="font-medium text-white/90">
                      {itemCount} {pluralize(itemCount, "item")}
                    </span>
                                    </div>

                                    <div className="flex items-center justify-between text-sm text-white/65">
                                        <span>Assigned RDC</span>
                                        <span className="font-medium capitalize text-white/90">{rdcId}</span>
                                    </div>

                                    <div className="flex items-center justify-between text-sm text-white/65">
                                        <span>Status</span>
                                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-100">
                      <BadgeCheck className="h-3.5 w-3.5" />
                      Ready
                    </span>
                                    </div>

                                    <div className="my-2 h-px bg-white/10" />

                                    <div className="flex items-center justify-between">
                                        <span className="text-sm text-white/65">Total</span>
                                        <span className="text-2xl font-semibold tracking-tight text-white">
                      {money(total)}
                    </span>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={goToCheckout}
                                    disabled={!items.length}
                                    className={cx(
                                        "mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-semibold transition",
                                        "bg-cyan-500/90 text-slate-950 hover:bg-cyan-400",
                                        !items.length && "cursor-not-allowed opacity-50 hover:bg-cyan-500/90"
                                    )}
                                >
                                    <ShoppingCart className="h-4 w-4" />
                                    Add Order
                                    <ChevronRight className="h-4 w-4" />
                                </button>

                                <Link
                                    href="/customer/products"
                                    className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.06] px-5 py-3 text-sm font-semibold text-white/90 hover:bg-white/[0.10] transition"
                                >
                                    <Plus className="h-4 w-4" />
                                    Add more products
                                </Link>
                            </GlassCard>
                        </motion.div>
                    </div>
                )}
            </motion.div>
        </ProtectedRoute>
    );
}