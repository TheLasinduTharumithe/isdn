"use client";

import * as React from "react";
import Link from "next/link";

import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
    Search,
    ShoppingCart,
    Sparkles,
    RefreshCw,
    Filter,
    X,
    Tag,
    Package,
    ArrowRight,
    Boxes,
} from "lucide-react";

import { useRegisterActions } from "kbar";

import ProtectedRoute from "@/components/ProtectedRoute";
import { listActiveProducts } from "@/services/products.service";
import type { Product } from "@/types";

type CartItem = {
    productId: string;
    name: string;
    unitPrice: number;
    qty: number;
};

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

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function money(n: number) {
    return `LKR ${Number(n || 0).toFixed(2)}`;
}

function pluralize(n: number, singular: string, plural?: string) {
    const p = plural ?? `${singular}s`;
    return n === 1 ? singular : p;
}

function initials(name?: string) {
    const parts = (name || "").trim().split(/\s+/).filter(Boolean);
    const a = parts[0]?.[0] ?? "P";
    const b = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? "" : "";
    return (a + b).toUpperCase();
}

function isDataImage(v: string) {
    return /^data:image\/[a-zA-Z0-9.+-]+;base64,/.test(v);
}

function isHttpUrl(v: string) {
    try {
        const u = new URL(v);
        return u.protocol === "http:" || u.protocol === "https:";
    } catch {
        return false;
    }
}

function safeImageSrc(v?: unknown): string | null {
    const s = typeof v === "string" ? v.trim() : "";
    if (!s) return null;
    if (isDataImage(s)) return s;
    if (isHttpUrl(s)) return s;
    return null;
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

/* ---------------- UI blocks ---------------- */

function SkeletonCard() {
    return (
        <GlassCard className="p-5">
            <div className="relative h-40 w-full overflow-hidden rounded-2xl bg-white/10">
                <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-white/10 to-transparent" />
            </div>

            <div className="mt-4 flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-2">
                    <div className="h-5 w-3/4 rounded bg-white/10" />
                    <div className="h-4 w-1/2 rounded bg-white/10" />
                </div>
                <div className="h-8 w-24 rounded-full bg-white/10" />
            </div>

            <div className="mt-4 space-y-2">
                <div className="h-4 w-full rounded bg-white/10" />
                <div className="h-4 w-5/6 rounded bg-white/10" />
                <div className="h-4 w-2/3 rounded bg-white/10" />
            </div>

            <div className="mt-5 h-10 w-full rounded-2xl bg-white/10" />

            <style>{`
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
      `}</style>
        </GlassCard>
    );
}

function EmptyState({
                        title,
                        description,
                        onClear,
                    }: {
    title: string;
    description: string;
    onClear?: () => void;
}) {
    return (
        <GlassCard className="p-10 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-white/[0.06] text-cyan-200">
                <Sparkles className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-white/90">{title}</h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-white/60">{description}</p>
            {onClear ? (
                <button
                    type="button"
                    onClick={onClear}
                    className={cx(
                        "mt-6 inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold",
                        "border-white/10 bg-white/[0.06] text-white/90 hover:bg-white/[0.10]",
                        "transition motion-reduce:transition-none"
                    )}
                >
                    <X className="h-4 w-4" />
                    Clear filters
                </button>
            ) : null}
        </GlassCard>
    );
}

function ErrorBanner({ message, onRetry }: { message: string; onRetry: () => void }) {
    return (
        <motion.div variants={fadeUp} className="mt-6">
            <GlassCard className="border-red-500/20 bg-red-500/10 p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                        <p className="text-sm font-semibold text-red-50">Couldn’t load products</p>
                        <p className="text-sm text-red-100/80">{message}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onRetry}
                        className={cx(
                            "inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-2 text-sm font-semibold",
                            "border-red-500/30 bg-red-500/10 text-red-50 hover:bg-red-500/20",
                            "transition motion-reduce:transition-none"
                        )}
                    >
                        <RefreshCw className="h-4 w-4" />
                        Retry
                    </button>
                </div>
            </GlassCard>
        </motion.div>
    );
}

/* ---------------- Page ---------------- */

export default function CustomerProductsPage() {
    const [products, setProducts] = React.useState<Product[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState<string | null>(null);

    const [cartCount, setCartCount] = React.useState(0);

    const [q, setQ] = React.useState("");
    const [category, setCategory] = React.useState<string>("all");

    const refreshCartCount = React.useCallback(() => {
        const cart = readCart();
        const totalQty = cart.reduce((sum, i) => sum + (Number(i.qty) || 0), 0);
        setCartCount(totalQty);
    }, []);

    React.useEffect(() => {
        refreshCartCount();
        const onStorage = (e: StorageEvent) => {
            if (e.key === CART_KEY) refreshCartCount();
        };
        window.addEventListener("storage", onStorage);
        return () => window.removeEventListener("storage", onStorage);
    }, [refreshCartCount]);

    const load = React.useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const list = await listActiveProducts();
            setProducts(list);
        } catch (e: any) {
            setError(e?.message ?? "Failed to load products.");
        } finally {
            setLoading(false);
        }
    }, []);

    React.useEffect(() => {
        let mounted = true;
        (async () => {
            setLoading(true);
            setError(null);
            try {
                const list = await listActiveProducts();
                if (mounted) setProducts(list);
            } catch (e: any) {
                if (mounted) setError(e?.message ?? "Failed to load products.");
            } finally {
                if (mounted) setLoading(false);
            }
        })();
        return () => {
            mounted = false;
        };
    }, []);

    const addToCart = (p: Product) => {
        const cart = readCart();
        const idx = cart.findIndex((c) => c.productId === p.id);

        if (idx >= 0) cart[idx] = { ...cart[idx], qty: cart[idx].qty + 1 };
        else {
            cart.push({
                productId: String(p.id),
                name: p.name,
                unitPrice: p.price,
                qty: 1,
            });
        }

        writeCart(cart);
        refreshCartCount();

        toast.success("Added to cart", { description: p.name });
    };

    const categories = React.useMemo(() => {
        const set = new Set<string>();
        for (const p of products) {
            const c = (p as any)?.category;
            if (typeof c === "string" && c.trim()) set.add(c.trim());
        }
        return Array.from(set).sort((a, b) => a.localeCompare(b));
    }, [products]);

    const filtered = React.useMemo(() => {
        const needle = q.trim().toLowerCase();
        const catFilter = category.toLowerCase();

        return products.filter((p) => {
            const name = (p.name ?? "").toLowerCase();
            const sku = ((p as any)?.sku ?? "").toString().toLowerCase();
            const desc = ((p as any)?.description ?? "").toString().toLowerCase();
            const cat = (((p as any)?.category ?? "") as string).toLowerCase();

            const matchesQuery =
                !needle || name.includes(needle) || sku.includes(needle) || desc.includes(needle);
            const matchesCategory = category === "all" || (cat && cat === catFilter);

            return matchesQuery && matchesCategory;
        });
    }, [products, q, category]);

    const clearFilters = () => {
        setQ("");
        setCategory("all");
    };

    const showEmptyProducts = !loading && !error && products.length === 0;
    const showEmptyFiltered = !loading && !error && products.length > 0 && filtered.length === 0;

    // Page-specific KBar actions (provider is global now)
    useRegisterActions(
        [
            {
                id: "open-cart",
                name: "Open cart",
                subtitle: "Go to /customer/cart",
                keywords: "cart checkout basket",
                perform: () => (window.location.href = "/customer/cart"),
                shortcut: ["g", "c"],
            },
            {
                id: "clear-filters",
                name: "Clear filters",
                subtitle: "Reset search + category",
                keywords: "reset filters clear",
                perform: () => clearFilters(),
                shortcut: ["c", "l"],
            },
            {
                id: "refresh-products",
                name: "Refresh products",
                subtitle: "Reload active products list",
                keywords: "reload refresh",
                perform: () => load(),
                shortcut: ["r"],
            },
        ],
        [q, category, load]
    );

    return (
        <ProtectedRoute allowRoles={["customer"]}>
            <motion.div
                initial="hidden"
                animate="show"
                variants={stagger}
                className="mx-auto w-full max-w-6xl px-0"
            >
                {/* Header */}
                <motion.div variants={fadeUp}>
                    <GlassCard className="p-6 sm:p-7">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                            <div className="space-y-2">
                                <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs text-white/70">
                                    <Package className="h-3.5 w-3.5" />
                                    Customer • Products
                                </div>

                                <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                                    Products
                                </h1>
                                <p className="text-sm text-white/60">
                                    Browse available items and add them to your cart.
                                </p>

                                <div className="mt-3 flex flex-wrap gap-2">
                                    <StatChip
                                        icon={<Boxes className="h-3.5 w-3.5" />}
                                        label="Showing"
                                        value={filtered.length}
                                    />
                                    <StatChip
                                        icon={<Tag className="h-3.5 w-3.5" />}
                                        label="Categories"
                                        value={category === "all" ? "All" : category}
                                    />
                                </div>
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={load}
                                    disabled={loading}
                                    className={cx(
                                        "inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold",
                                        "border border-white/10 bg-white/[0.06] text-white/90 hover:bg-white/[0.10]",
                                        "transition motion-reduce:transition-none",
                                        loading && "cursor-not-allowed opacity-60 hover:bg-white/[0.06]"
                                    )}
                                    aria-label="Refresh products"
                                >
                                    <RefreshCw className={cx("h-4 w-4", loading && "animate-spin")} />
                                    {loading ? "Refreshing…" : "Refresh"}
                                </button>
                            </div>
                        </div>
                    </GlassCard>
                </motion.div>

                {/* Filters */}
                <motion.div variants={fadeUp} className="mt-6">
                    <GlassCard className="p-5 sm:p-6">
                        <div className="grid gap-3 md:grid-cols-12 md:items-end">
                            <div className="md:col-span-7">
                                <label className="mb-1.5 block text-xs font-medium text-white/70">Search</label>

                                <div className="relative">
                                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
                                    <input
                                        value={q}
                                        onChange={(e) => setQ(e.target.value)}
                                        placeholder="Search by name, SKU, or description…"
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
                                                onClick={() => setQ("")}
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
                                    Client-side filtering • Results update instantly.
                                </p>
                            </div>

                            <div className="md:col-span-3">
                                <label className="mb-1.5 block text-xs font-medium text-white/70">
                                    Category (optional)
                                </label>

                                <div className="relative">
                                    <Tag className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
                                    <select
                                        value={category}
                                        onChange={(e) => setCategory(e.target.value)}
                                        className={cx(
                                            "w-full appearance-none rounded-2xl border bg-white/[0.05] pl-10 pr-9 py-2.5 text-sm text-white/90",
                                            "border-white/10 outline-none",
                                            "transition-colors motion-reduce:transition-none",
                                            "focus:border-white/20 focus:bg-white/[0.08]"
                                        )}
                                    >
                                        <option value="all" className="bg-[#0b1020] text-white">
                                            All categories
                                        </option>
                                        {categories.map((c) => (
                                            <option key={c} value={c} className="bg-[#0b1020] text-white">
                                                {c}
                                            </option>
                                        ))}
                                    </select>
                                    <Filter className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
                                </div>
                            </div>

                            <div className="md:col-span-2">
                                <button
                                    type="button"
                                    onClick={clearFilters}
                                    className={cx(
                                        "w-full rounded-2xl border px-4 py-2.5 text-sm font-semibold",
                                        "border-white/10 bg-white/[0.06] text-white/90 hover:bg-white/[0.10]",
                                        "transition motion-reduce:transition-none"
                                    )}
                                >
                                    Clear
                                </button>
                            </div>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-white/50">
              <span>
                Showing{" "}
                  <span className="font-medium text-white/80">{filtered.length}</span>{" "}
                  {pluralize(filtered.length, "item")}
                  {products.length ? (
                      <>
                          {" "}
                          (out of{" "}
                          <span className="font-medium text-white/80">{products.length}</span>)
                      </>
                  ) : null}
              </span>
                            <span className="hidden sm:inline">Tip: Press Ctrl K / ⌘K for quick actions.</span>
                        </div>
                    </GlassCard>
                </motion.div>

                {/* Error */}
                {error ? <ErrorBanner message={error} onRetry={load} /> : null}

                {/* Loading */}
                {loading ? (
                    <motion.div variants={fadeUp} className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {Array.from({ length: 9 }).map((_, i) => (
                            <SkeletonCard key={i} />
                        ))}
                    </motion.div>
                ) : null}

                {/* Empty */}
                {showEmptyProducts ? (
                    <motion.div variants={fadeUp} className="mt-6">
                        <EmptyState
                            title="No products available"
                            description="There are no active products right now. Please check back later."
                        />
                    </motion.div>
                ) : null}

                {showEmptyFiltered ? (
                    <motion.div variants={fadeUp} className="mt-6">
                        <EmptyState
                            title="No matches found"
                            description="Try a different search term or clear filters to see all products."
                            onClear={clearFilters}
                        />
                    </motion.div>
                ) : null}

                {/* Product Grid */}
                {!loading && !error && filtered.length > 0 ? (
                    <motion.div variants={stagger} className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {filtered.map((p) => {
                            const sku = (p as any)?.sku;
                            const cat = (p as any)?.category;
                            const desc = (p as any)?.description;
                            const img = safeImageSrc((p as any)?.imageUrl);

                            return (
                                <motion.div
                                    key={p.id}
                                    variants={fadeUp}
                                    whileHover={{ y: -4 }}
                                    transition={{ type: "spring", stiffness: 320, damping: 24 }}
                                    className={cx(
                                        "group overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06] backdrop-blur-xl",
                                        "shadow-[0_20px_70px_-50px_rgba(0,0,0,0.85)] ring-1 ring-white/5"
                                    )}
                                >
                                    {/* Image */}
                                    <div className="relative h-44 w-full border-b border-white/10 bg-black/20">
                                        {img ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img src={img} alt={p.name} className="h-full w-full object-cover" />
                                        ) : (
                                            <div className="grid h-full w-full place-items-center">
                                                <div className="grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-white/[0.06] text-sm font-semibold text-white/80">
                                                    {initials(p.name)}
                                                </div>
                                            </div>
                                        )}

                                        {/* Price */}
                                        <div className="absolute right-3 top-3 rounded-full border border-white/10 bg-black/35 px-3 py-1 text-sm font-semibold text-white/90 backdrop-blur">
                                            {money(Number(p.price))}
                                        </div>
                                    </div>

                                    {/* Content */}
                                    <div className="p-5">
                                        <div className="min-w-0">
                                            <h3 className="truncate text-base font-semibold text-white/90">{p.name}</h3>

                                            <p className="mt-1 text-xs text-white/55">
                                                {sku ? (
                                                    <>
                                                        SKU: <span className="font-medium text-white/70">{sku}</span>
                                                    </>
                                                ) : (
                                                    <span>No SKU</span>
                                                )}
                                                {cat ? (
                                                    <>
                                                        {" "}
                                                        • <span className="capitalize">{String(cat)}</span>
                                                    </>
                                                ) : null}
                                            </p>
                                        </div>

                                        <div className="mt-4">
                                            {desc ? (
                                                <p className="line-clamp-3 text-sm leading-relaxed text-white/65">
                                                    {String(desc)}
                                                </p>
                                            ) : (
                                                <p className="text-sm text-white/45">No description provided.</p>
                                            )}
                                        </div>

                                        <motion.button
                                            type="button"
                                            onClick={() => addToCart(p)}
                                            whileTap={{ scale: 0.98 }}
                                            className={cx(
                                                "mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold",
                                                "bg-cyan-500/90 text-slate-950 hover:bg-cyan-400",
                                                "border border-white/10 shadow-[0_12px_30px_-18px_rgba(34,211,238,0.9)]",
                                                "transition motion-reduce:transition-none",
                                                "focus:outline-none focus:ring-2 focus:ring-white/20"
                                            )}
                                        >
                                            <ShoppingCart className="h-4 w-4" />
                                            Add to cart
                                            <ArrowRight className="h-4 w-4" />
                                        </motion.button>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </motion.div>
                ) : null}

                {/* Floating Cart Button */}
                <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
                    <Link
                        href="/customer/cart"
                        className={cx(
                            "fixed bottom-5 right-5 z-40 inline-flex items-center gap-3 rounded-3xl border px-4 py-3",
                            "border-white/10 bg-black/35 text-white shadow-[0_30px_90px_-60px_rgba(0,0,0,0.92)] backdrop-blur-xl",
                            "transition-transform motion-reduce:transition-none hover:-translate-y-0.5"
                        )}
                        aria-label={`Open cart (${cartCount} items)`}
                    >
            <span className="grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-white/[0.06]">
              <ShoppingCart className="h-5 w-5 text-white/85" />
            </span>

                        <span className="flex flex-col leading-tight">
              <span className="text-sm font-semibold">Cart</span>
              <span className="text-xs text-white/60">
                {cartCount} {pluralize(cartCount, "item")}
              </span>
            </span>

                        <AnimatePresence mode="popLayout">
                            <motion.span
                                key={cartCount}
                                initial={{ scale: 0.85, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0.85, opacity: 0 }}
                                className={cx(
                                    "ml-1 inline-flex min-w-[2.25rem] items-center justify-center rounded-full px-2 py-1 text-xs font-semibold",
                                    "bg-white/10 text-white/90"
                                )}
                            >
                                {cartCount}
                            </motion.span>
                        </AnimatePresence>
                    </Link>
                </motion.div>
            </motion.div>
        </ProtectedRoute>
    );
}