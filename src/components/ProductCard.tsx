"use client";

import * as React from "react";
import type { Product } from "@/types";
import { motion, useReducedMotion, AnimatePresence } from "framer-motion";
import {
    ShoppingCart,
    Package,
    Tag,
    BadgeCheck,
    Sparkles,
    ArrowUpRight,
    Image as ImageIcon,
    Layers,
    Pencil,
    Trash2,
} from "lucide-react";

type Props = {
    product: Product;
    onAddToCart?: (product: Product) => void;
    onEdit?: (product: Product) => void;
    onDelete?: (product: Product) => void;
};

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function formatMoney(value: number) {
    return `LKR ${Number(value || 0).toFixed(2)}`;
}

function initials(name: string) {
    const parts = String(name || "")
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2);
    const a = parts[0]?.[0] ?? "P";
    const b = parts[1]?.[0] ?? "";
    return (a + b).toUpperCase();
}

function toneFromCategory(category?: string) {
    const c = String(category || "").toLowerCase();
    if (c.includes("beverage") || c.includes("drink")) return "cyan";
    if (c.includes("snack")) return "amber";
    if (c.includes("dairy")) return "emerald";
    if (c.includes("fresh") || c.includes("veg") || c.includes("fruit")) return "lime";
    if (c.includes("meat") || c.includes("frozen")) return "rose";
    return "slate";
}

function toneClasses(tone: string) {
    switch (tone) {
        case "cyan":
            return {
                badge: "bg-cyan-500/10 text-cyan-200 ring-cyan-400/20",
                glow: "from-cyan-500/14 via-cyan-400/7 to-transparent",
                price: "text-cyan-200",
                cta: "bg-cyan-500/90 hover:bg-cyan-400 text-slate-950 shadow-[0_12px_30px_-18px_rgba(34,211,238,0.9)]",
            };
        case "emerald":
            return {
                badge: "bg-emerald-500/10 text-emerald-200 ring-emerald-400/20",
                glow: "from-emerald-500/14 via-emerald-400/7 to-transparent",
                price: "text-emerald-200",
                cta: "bg-emerald-500/90 hover:bg-emerald-400 text-slate-950 shadow-[0_12px_30px_-18px_rgba(16,185,129,0.9)]",
            };
        case "amber":
            return {
                badge: "bg-amber-500/10 text-amber-200 ring-amber-400/20",
                glow: "from-amber-500/14 via-amber-400/7 to-transparent",
                price: "text-amber-200",
                cta: "bg-amber-500/90 hover:bg-amber-400 text-slate-950 shadow-[0_12px_30px_-18px_rgba(245,158,11,0.9)]",
            };
        case "rose":
            return {
                badge: "bg-rose-500/10 text-rose-200 ring-rose-400/20",
                glow: "from-rose-500/14 via-rose-400/7 to-transparent",
                price: "text-rose-200",
                cta: "bg-rose-500/90 hover:bg-rose-400 text-slate-950 shadow-[0_12px_30px_-18px_rgba(244,63,94,0.9)]",
            };
        case "lime":
            return {
                badge: "bg-lime-500/10 text-lime-200 ring-lime-400/20",
                glow: "from-lime-500/14 via-lime-400/7 to-transparent",
                price: "text-lime-200",
                cta: "bg-lime-500/90 hover:bg-lime-400 text-slate-950 shadow-[0_12px_30px_-18px_rgba(163,230,53,0.9)]",
            };
        default:
            return {
                badge: "bg-white/10 text-white/80 ring-white/15",
                glow: "from-white/12 via-white/6 to-transparent",
                price: "text-white",
                cta: "bg-white text-black hover:bg-white/90 shadow-[0_12px_30px_-18px_rgba(255,255,255,0.35)]",
            };
    }
}

export default function ProductCard({
                                        product,
                                        onAddToCart,
                                        onEdit,
                                        onDelete,
                                    }: Props) {
    const reduceMotion = useReducedMotion();
    const tone = toneFromCategory(product.category);
    const t = toneClasses(tone);

    const [imgOk, setImgOk] = React.useState(true);
    const [added, setAdded] = React.useState(false);

    const hasImage = Boolean((product as any)?.imageUrl);
    const imageUrl = (product as any)?.imageUrl as string | undefined;

    const handleAdd = async () => {
        if (!onAddToCart) return;
        onAddToCart(product);
        if (!reduceMotion) {
            setAdded(true);
            window.setTimeout(() => setAdded(false), 900);
        }
    };

    const handleEdit = () => {
        if (!onEdit) return;
        onEdit(product);
    };

    const handleDelete = () => {
        if (!onDelete) return;
        const ok = window.confirm(`Are you sure you want to delete "${product.name}"?`);
        if (!ok) return;
        onDelete(product);
    };

    return (
        <motion.article
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
            whileHover={
                reduceMotion
                    ? undefined
                    : { y: -3, transition: { type: "spring", stiffness: 420, damping: 28 } }
            }
            className={cx(
                "group relative flex h-full flex-col overflow-hidden rounded-3xl",
                "border border-white/10 bg-white/[0.05] backdrop-blur-xl",
                "shadow-[0_22px_90px_-52px_rgba(0,0,0,0.85)]",
                "text-white"
            )}
        >
            <div
                aria-hidden
                className={cx(
                    "pointer-events-none absolute -inset-10 opacity-90",
                    "bg-gradient-to-br",
                    t.glow
                )}
            />

            <div
                aria-hidden
                className="pointer-events-none absolute inset-0 opacity-[0.06]"
                style={{
                    backgroundImage:
                        "linear-gradient(to right, rgba(255,255,255,.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,.35) 1px, transparent 1px)",
                    backgroundSize: "22px 22px",
                }}
            />

            <div className="relative">
                <div className="relative aspect-[16/10] w-full overflow-hidden">
                    {hasImage && imgOk ? (
                        <img
                            src={imageUrl}
                            alt={product.name}
                            onError={() => setImgOk(false)}
                            className={cx(
                                "h-full w-full object-cover",
                                "transition duration-500 group-hover:scale-[1.03]",
                                "motion-reduce:transition-none motion-reduce:transform-none"
                            )}
                        />
                    ) : (
                        <div className="flex h-full w-full items-center justify-center bg-black/25">
                            <div className="flex flex-col items-center gap-2">
                                <span
                                    className={cx(
                                        "inline-flex h-14 w-14 items-center justify-center rounded-2xl",
                                        "bg-white/10 ring-1 ring-white/15"
                                    )}
                                >
                                    {hasImage ? (
                                        <ImageIcon className="h-6 w-6 text-white/70" />
                                    ) : (
                                        <Layers className="h-6 w-6 text-white/70" />
                                    )}
                                </span>
                                <span className="text-sm font-semibold text-white/85">
                                    {initials(product.name)}
                                </span>
                                <span className="text-xs text-white/55">
                                    {hasImage ? "Image unavailable" : "No image"}
                                </span>
                            </div>
                        </div>
                    )}

                    <div className="absolute left-4 right-4 top-4 flex items-start justify-between gap-3">
                        <span
                            className={cx(
                                "inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ring-1",
                                t.badge
                            )}
                            title="SKU"
                        >
                            <Tag className="h-3.5 w-3.5" />
                            <span className="font-mono">{product.sku}</span>
                        </span>

                        <span
                            className={cx(
                                "inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1",
                                "bg-black/30 text-white/90 ring-white/10"
                            )}
                        >
                            <span className={cx("text-sm font-bold tracking-tight", t.price)}>
                                {formatMoney(product.price)}
                            </span>
                        </span>
                    </div>

                    <div
                        aria-hidden
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/45 to-transparent"
                    />
                </div>
            </div>

            <div className="relative flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <h3 className="truncate text-lg font-semibold text-white">
                            {product.name}
                        </h3>

                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/60">
                            <span className="inline-flex items-center gap-1">
                                <Package className="h-3.5 w-3.5" />
                                Product
                            </span>

                            {product.category ? (
                                <span
                                    className={cx(
                                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ring-1",
                                        t.badge
                                    )}
                                >
                                    <Sparkles className="h-3.5 w-3.5" />
                                    <span className="capitalize">{product.category}</span>
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2 py-0.5 ring-1 ring-white/10">
                                    <Sparkles className="h-3.5 w-3.5" />
                                    General
                                </span>
                            )}
                        </div>
                    </div>

                    <span
                        className={cx(
                            "inline-flex h-10 w-10 items-center justify-center rounded-2xl",
                            "bg-white/8 ring-1 ring-white/12",
                            "text-white/65 transition",
                            "group-hover:bg-white/12 group-hover:text-white/85"
                        )}
                        title="Details"
                    >
                        <ArrowUpRight className="h-4 w-4" />
                    </span>
                </div>

                {product.description ? (
                    <p className="mt-3 line-clamp-3 text-sm text-white/70">
                        {product.description}
                    </p>
                ) : (
                    <p className="mt-3 text-sm text-white/45 italic">
                        No description available.
                    </p>
                )}

                <div className="mt-5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-white/55">
                        <BadgeCheck className="h-4 w-4 text-white/45" />
                        <span className="truncate">Premium card • iOS glass</span>
                    </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                    {onAddToCart ? (
                        <motion.button
                            type="button"
                            onClick={handleAdd}
                            whileHover={reduceMotion ? undefined : { y: -1 }}
                            whileTap={reduceMotion ? undefined : { scale: 0.99 }}
                            className={cx(
                                "inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold",
                                "border border-white/10",
                                t.cta,
                                "transition motion-reduce:transition-none"
                            )}
                        >
                            <ShoppingCart className="h-4 w-4" />
                            Add
                        </motion.button>
                    ) : null}

                    {onEdit ? (
                        <motion.button
                            type="button"
                            onClick={handleEdit}
                            whileHover={reduceMotion ? undefined : { y: -1 }}
                            whileTap={reduceMotion ? undefined : { scale: 0.99 }}
                            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-amber-400/20 bg-amber-500/10 px-4 py-2.5 text-sm font-semibold text-amber-100 transition hover:bg-amber-500/20"
                        >
                            <Pencil className="h-4 w-4" />
                            Update
                        </motion.button>
                    ) : null}

                    {onDelete ? (
                        <motion.button
                            type="button"
                            onClick={handleDelete}
                            whileHover={reduceMotion ? undefined : { y: -1 }}
                            whileTap={reduceMotion ? undefined : { scale: 0.99 }}
                            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-red-400/20 bg-red-500/10 px-4 py-2.5 text-sm font-semibold text-red-100 transition hover:bg-red-500/20"
                        >
                            <Trash2 className="h-4 w-4" />
                            Delete
                        </motion.button>
                    ) : null}
                </div>

                <AnimatePresence>
                    {added ? (
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 10 }}
                            className="pointer-events-none absolute bottom-5 left-5 right-5 rounded-2xl border border-emerald-300/20 bg-emerald-500/10 p-3 text-xs text-emerald-100"
                        >
                            <div className="flex items-center gap-2">
                                <BadgeCheck className="h-4 w-4 text-emerald-200" />
                                Added to cart
                            </div>
                        </motion.div>
                    ) : null}
                </AnimatePresence>
            </div>
        </motion.article>
    );
}