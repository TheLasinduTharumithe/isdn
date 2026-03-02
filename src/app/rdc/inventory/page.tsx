// src/app/rdc/inventory/page.tsx
"use client";

import * as React from "react";
import { onAuthStateChanged } from "firebase/auth";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
    Boxes,
    Search,
    RefreshCw,
    AlertTriangle,
    Sparkles,
    PackagePlus,
    Save,
    Hash,
    ShieldCheck,
    Database,
    CircleDashed,
    TrendingUp,
    MinusCircle,
    CheckCircle2,
    X,
    Info,
} from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";

import { auth } from "@/lib/firebase";
import { getUserDoc } from "@/services/users.service";
import { getInventoryByRdc, upsertInventoryQty } from "@/services/inventory.service";
import type { InventoryItem } from "@/types";

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function isFiniteNonNegative(n: number) {
    return Number.isFinite(n) && n >= 0;
}

function normalizeQtyInput(v: string) {
    if (v === "") return "";
    const cleaned = v.replace(/[^\d.]/g, "");
    const parts = cleaned.split(".");
    if (parts.length <= 1) return cleaned;
    return `${parts[0]}.${parts.slice(1).join("")}`;
}

function fmtNum(n: number) {
    return new Intl.NumberFormat().format(Number(n || 0));
}

function SkeletonBlock({ className }: { className: string }) {
    return (
        <div
            className={cx(
                "animate-pulse rounded bg-white/15 motion-reduce:animate-none",
                className
            )}
        />
    );
}

function ToneBanner({
                        tone,
                        title,
                        message,
                    }: {
    tone: "error" | "warn" | "success";
    title: string;
    message: string;
}) {
    const styles =
        tone === "error"
            ? "border-rose-200/25 bg-rose-500/10 text-rose-50"
            : tone === "warn"
                ? "border-amber-200/25 bg-amber-500/10 text-amber-50"
                : "border-emerald-200/25 bg-emerald-500/10 text-emerald-50";

    const Icon =
        tone === "error" ? AlertTriangle : tone === "warn" ? Info : CheckCircle2;

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={cx(
                "relative overflow-hidden rounded-3xl border p-4 text-sm shadow-[0_18px_60px_-30px_rgba(0,0,0,0.7)] backdrop-blur-xl",
                styles
            )}
        >
            <div aria-hidden className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-3xl" />
            <div className="relative flex items-start gap-2">
                <Icon className="mt-0.5 h-4 w-4" />
                <div className="min-w-0">
                    <div className="font-semibold">{title}</div>
                    <p className="mt-1 opacity-90">{message}</p>
                </div>
            </div>
        </motion.div>
    );
}

function Toast({
                   message,
                   onClose,
               }: {
    message: string;
    onClose: () => void;
}) {
    React.useEffect(() => {
        const t = window.setTimeout(() => onClose(), 2600);
        return () => window.clearTimeout(t);
    }, [onClose]);

    return (
        <AnimatePresence>
            <motion.div
                className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-3"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
            >
                <div
                    className={cx(
                        "pointer-events-auto flex max-w-xl items-start gap-3 rounded-3xl border border-emerald-200/25 bg-[#0b1220]/92 px-4 py-3",
                        "shadow-[0_24px_80px_-40px_rgba(0,0,0,0.85)] backdrop-blur-xl"
                    )}
                    role="status"
                    aria-live="polite"
                >
                    <span className="mt-1 inline-flex h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400" />
                    <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-white">Saved</div>
                        <div className="mt-0.5 truncate text-sm text-white/75">{message}</div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="pointer-events-auto inline-flex items-center gap-1 rounded-2xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-white/75 hover:bg-white/10"
                    >
                        <X className="h-3.5 w-3.5" />
                        Close
                    </button>
                </div>
            </motion.div>
        </AnimatePresence>
    );
}

function StatCard({
                      label,
                      value,
                      subtext,
                      Icon,
                  }: {
    label: string;
    value: React.ReactNode;
    subtext?: string;
    Icon: React.ComponentType<{ className?: string }>;
}) {
    return (
        <motion.div
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.99 }}
            className="relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06] p-4 shadow-[0_18px_60px_-30px_rgba(0,0,0,0.7)] backdrop-blur-xl"
        >
            <div aria-hidden className="pointer-events-none absolute -left-10 -top-10 h-32 w-32 rounded-full bg-white/10 blur-3xl" />
            <div className="relative flex items-start gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-white/5">
                    <Icon className="h-5 w-5 text-white/80" />
                </div>
                <div className="min-w-0">
                    <div className="text-xs font-medium text-white/65">{label}</div>
                    <div className="mt-1 text-2xl font-semibold tracking-tight text-white">
                        {value}
                    </div>
                    {subtext ? <div className="mt-1 text-xs text-white/55">{subtext}</div> : null}
                </div>
            </div>
        </motion.div>
    );
}

function QtyEditor({
                       value,
                       onChange,
                       error,
                       disabled,
                   }: {
    value: string;
    onChange: (next: string) => void;
    error?: string | null;
    disabled?: boolean;
}) {
    return (
        <div className="flex flex-col gap-1">
            <input
                className={cx(
                    "h-10 w-32 rounded-2xl border bg-white/5 px-3 text-sm text-white shadow-sm outline-none transition placeholder:text-white/35",
                    error
                        ? "border-rose-200/30 focus:border-rose-200/40 focus:ring-2 focus:ring-rose-500/10"
                        : "border-white/10 focus:border-white/20 focus:ring-2 focus:ring-white/10",
                    disabled && "cursor-not-allowed bg-white/5 text-white/45"
                )}
                value={value}
                onChange={(e) => onChange(normalizeQtyInput(e.target.value))}
                inputMode="numeric"
                aria-invalid={Boolean(error)}
                disabled={disabled}
            />
            {error ? (
                <div className="text-xs font-medium text-rose-200">{error}</div>
            ) : (
                <div className="text-xs text-white/55">Qty must be ≥ 0</div>
            )}
        </div>
    );
}

function EmptyState({ title, desc }: { title: string; desc: string }) {
    return (
        <div className="flex flex-col items-center justify-center px-5 py-12 text-center">
            <div className="rounded-3xl border border-dashed border-white/15 bg-white/[0.05] px-6 py-6 backdrop-blur">
                <div className="flex items-center justify-center gap-2 text-sm font-semibold text-white">
                    <Sparkles className="h-4 w-4 text-white/70" />
                    {title}
                </div>
                <div className="mt-1 max-w-md text-sm text-white/70">{desc}</div>
            </div>
        </div>
    );
}

function LoadingTableSkeleton() {
    return (
        <div className="overflow-x-auto">
            <table className="min-w-[860px] w-full text-sm">
                <thead className="sticky top-0 z-10 bg-white/[0.05] text-left text-white/60 backdrop-blur">
                <tr>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide">Product ID</th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide">Qty</th>
                    <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide">Action</th>
                </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                {Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i}>
                        <td className="px-5 py-4">
                            <SkeletonBlock className="h-4 w-48" />
                            <div className="mt-2">
                                <SkeletonBlock className="h-3 w-64 bg-white/10" />
                            </div>
                        </td>
                        <td className="px-5 py-4">
                            <SkeletonBlock className="h-10 w-32" />
                        </td>
                        <td className="px-5 py-4 text-right">
                            <div className="ml-auto flex justify-end">
                                <SkeletonBlock className="h-10 w-24" />
                            </div>
                        </td>
                    </tr>
                ))}
                </tbody>
            </table>
        </div>
    );
}

export default function RdcInventoryPage() {
    const reduce = useReducedMotion();

    const [uid, setUid] = React.useState<string | null>(null);
    const [rdcId, setRdcId] = React.useState<string | null>(null);

    const [loading, setLoading] = React.useState(true);
    const [refreshing, setRefreshing] = React.useState(false);
    const [busyRow, setBusyRow] = React.useState<string | null>(null);

    const [error, setError] = React.useState<string | null>(null);
    const [toast, setToast] = React.useState<string | null>(null);

    const [items, setItems] = React.useState<InventoryItem[]>([]);
    const [edit, setEdit] = React.useState<Record<string, string>>({});
    const [rowError, setRowError] = React.useState<Record<string, string | null>>({});

    const [newProductId, setNewProductId] = React.useState("");
    const [newQty, setNewQty] = React.useState<string>("");

    const [q, setQ] = React.useState("");

    React.useEffect(() => {
        const unsub = onAuthStateChanged(auth, async (u) => {
            setUid(u?.uid ?? null);
            if (!u) {
                setRdcId(null);
                setLoading(false);
                return;
            }

            try {
                const user = await getUserDoc(u.uid);
                setRdcId(user?.rdcId ?? null);
            } finally {
                setLoading(false);
            }
        });

        return () => unsub();
    }, []);

    const load = React.useCallback(
        async (opts?: { silent?: boolean }) => {
            if (!rdcId) return;

            setError(null);

            const silent = Boolean(opts?.silent);
            if (!silent) setLoading(true);
            else setRefreshing(true);

            try {
                const list = await getInventoryByRdc(rdcId);
                setItems(list);

                const map: Record<string, string> = {};
                for (const it of list) map[it.productId] = String(it.qty ?? 0);
                setEdit(map);
                setRowError({});
            } catch (e: any) {
                setError(e?.message ?? "Failed to load inventory.");
            } finally {
                if (!silent) setLoading(false);
                setRefreshing(false);
            }
        },
        [rdcId]
    );

    React.useEffect(() => {
        load();
    }, [load]);

    const filteredItems = React.useMemo(() => {
        const term = q.trim().toLowerCase();
        const sorted = items.slice().sort((a, b) => a.productId.localeCompare(b.productId));
        if (!term) return sorted;
        return sorted.filter((it) => it.productId.toLowerCase().includes(term));
    }, [items, q]);

    const stats = React.useMemo(() => {
        const total = items.length;
        const out = items.filter((it) => Number(it.qty ?? 0) <= 0).length;
        const sum = items.reduce((acc, it) => acc + Number(it.qty ?? 0), 0);
        return { total, out, sum };
    }, [items]);

    const validateQty = React.useCallback((value: string) => {
        const n = Number(value);
        if (value === "") return "Qty is required.";
        if (!Number.isFinite(n) || n < 0) return "Qty must be 0 or more.";
        return null;
    }, []);

    const saveRow = async (productId: string) => {
        if (!rdcId) return;

        setError(null);

        const val = edit[productId];
        const localErr = validateQty(val);
        setRowError((prev) => ({ ...prev, [productId]: localErr }));
        if (localErr) return;

        setBusyRow(productId);
        try {
            const qty = Number(val);
            await upsertInventoryQty(rdcId, productId, qty);

            setToast(`Updated ${productId} to qty ${qty}.`);
            await load({ silent: true });
        } catch (e: any) {
            setError(e?.message ?? "Failed to update qty.");
        } finally {
            setBusyRow(null);
        }
    };

    const addNewItem = async () => {
        if (!rdcId) return;

        setError(null);

        const pid = newProductId.trim();
        const qty = Number(newQty);

        if (!pid) {
            setError("Please enter productId.");
            return;
        }
        if (!isFiniteNonNegative(qty) || newQty === "") {
            setError("Qty must be a valid number (0 or more).");
            return;
        }

        setBusyRow("__new__");
        try {
            await upsertInventoryQty(rdcId, pid, qty);
            setToast(`Added/Updated ${pid} with qty ${qty}.`);

            setNewProductId("");
            setNewQty("");

            await load({ silent: true });
        } catch (e: any) {
            setError(e?.message ?? "Failed to add inventory item.");
        } finally {
            setBusyRow(null);
        }
    };

    const canSubmitNew = Boolean(
        rdcId && newProductId.trim() && newQty !== "" && isFiniteNonNegative(Number(newQty))
    );

    const missingRdcId = !rdcId && !loading;

    // premium surface token
    const surface =
        "relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06] shadow-[0_18px_60px_-30px_rgba(0,0,0,0.7)] backdrop-blur-xl";

    const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        // page spotlight
        const el = e.currentTarget;
        const r = el.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width) * 100;
        const y = ((e.clientY - r.top) / r.height) * 100;
        el.style.setProperty("--x", `${x}%`);
        el.style.setProperty("--y", `${y}%`);
    };

    return (
        <ProtectedRoute allowRoles={["rdc"]}>
            {toast ? <Toast message={toast} onClose={() => setToast(null)} /> : null}

            <div onPointerMove={onPointerMove} className="relative space-y-6 text-white">
                {/* Background */}
                <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
                    <div className="absolute -top-40 left-1/2 h-[520px] w-[920px] -translate-x-1/2 rounded-full bg-gradient-to-r from-cyan-500/18 via-violet-500/18 to-amber-500/18 blur-3xl" />
                    <div className="absolute inset-0 bg-[radial-gradient(900px_circle_at_25%_15%,rgba(34,211,238,0.12),transparent_55%),radial-gradient(800px_circle_at_75%_20%,rgba(167,139,250,0.12),transparent_55%),radial-gradient(700px_circle_at_60%_85%,rgba(251,191,36,0.10),transparent_55%)]" />
                    <div className="absolute inset-0 opacity-[0.12] [background-image:radial-gradient(rgba(255,255,255,0.9)_1px,transparent_1px)] [background-size:18px_18px]" />
                </div>

                {/* Header */}
                <motion.div
                    initial={reduce ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-wrap items-start justify-between gap-4"
                >
                    <div className="min-w-0">
                        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-xs text-white/70 backdrop-blur">
                            <ShieldCheck className="h-4 w-4 text-cyan-200" />
                            RDC • Inventory
                            <span className="ml-1 inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-white/70">
                <Sparkles className="h-3.5 w-3.5" />
                Premium UI
              </span>
                        </div>

                        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                            Inventory
                        </h1>
                        <p className="mt-1 text-sm text-white/70">
                            Manage stock quantities for your RDC — inline edits with safe validation.
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        <motion.button
                            whileTap={{ scale: 0.98 }}
                            type="button"
                            onClick={() => load({ silent: true })}
                            disabled={loading || refreshing || !rdcId}
                            className={cx(
                                "inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-sm font-semibold shadow-sm",
                                "transition motion-reduce:transition-none",
                                loading || refreshing || !rdcId
                                    ? "cursor-not-allowed border-white/10 bg-white/5 text-white/40"
                                    : "border-white/10 bg-white/[0.08] text-white hover:bg-white/[0.12]"
                            )}
                            aria-busy={loading || refreshing}
                        >
                            <RefreshCw className={cx("h-4 w-4", refreshing ? "animate-spin" : "")} />
                            {refreshing ? "Refreshing…" : "Refresh"}
                        </motion.button>
                    </div>
                </motion.div>

                {/* Alerts */}
                {missingRdcId ? (
                    <ToneBanner
                        tone="warn"
                        title="RDC ID missing"
                        message={`Your account has no rdcId. Please set it in Firestore: users/${
                            uid ?? "{uid}"
                        } (field: rdcId).`}
                    />
                ) : null}

                {error ? <ToneBanner tone="error" title="Something went wrong" message={error} /> : null}

                {/* Top row: Search + Stats */}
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
                            <div className="relative flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                                        <Database className="h-4 w-4 text-white/80" />
                                        Stock table
                                    </div>
                                    <div className="mt-1 text-xs text-white/70">
                                        Edit qty inline and click <span className="font-semibold text-white">Save</span>. Table scrolls
                                        horizontally on mobile.
                                    </div>
                                </div>

                                <div className="flex w-full flex-col gap-1 sm:w-auto">
                                    <label className="text-xs font-medium text-white/75">Search</label>
                                    <div className="relative">
                                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
                                        <input
                                            value={q}
                                            onChange={(e) => setQ(e.target.value)}
                                            placeholder="Search by product ID…"
                                            className="h-10 w-full rounded-2xl border border-white/10 bg-white/5 pl-10 pr-3 text-sm text-white shadow-sm outline-none transition placeholder:text-white/35 focus:border-white/20 focus:ring-2 focus:ring-white/10 sm:w-80 motion-reduce:transition-none"
                                        />
                                    </div>
                                    <div className="text-xs text-white/55">
                                        Tip: match order items’ <span className="font-mono text-white/80">productId</span>.
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="lg:col-span-4">
                        <div className="grid grid-cols-2 gap-3">
                            <StatCard
                                label="Products"
                                Icon={Boxes}
                                value={loading ? <SkeletonBlock className="h-7 w-16" /> : stats.total}
                            />
                            <StatCard
                                label="Out of stock"
                                Icon={MinusCircle}
                                value={loading ? <SkeletonBlock className="h-7 w-16" /> : stats.out}
                            />
                            <div className="col-span-2">
                                <StatCard
                                    label="Total units (sum)"
                                    Icon={TrendingUp}
                                    value={loading ? <SkeletonBlock className="h-7 w-24" /> : fmtNum(stats.sum)}
                                    subtext="Sum of qty values for this RDC."
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Main layout */}
                <div className="grid gap-4 lg:grid-cols-3">
                    {/* Table */}
                    <div className="lg:col-span-2">
                        <div className={cx(surface, "overflow-hidden")}>
                            <div className="border-b border-white/10 px-5 py-4">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                                            <Boxes className="h-4 w-4 text-white/80" />
                                            Inventory list
                                        </h2>
                                        <p className="mt-1 text-xs text-white/70">
                                            {loading
                                                ? "Loading items…"
                                                : filteredItems.length
                                                    ? `Showing ${filteredItems.length} item(s)`
                                                    : q.trim()
                                                        ? "No matches for your search."
                                                        : "No inventory items yet for this RDC."}
                                        </p>
                                    </div>

                                    <div className="hidden items-center gap-2 sm:flex">
                    <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-semibold text-white/75">
                      Qty must be ≥ 0
                    </span>
                                    </div>
                                </div>
                            </div>

                            {loading ? (
                                <LoadingTableSkeleton />
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="min-w-[860px] w-full text-sm">
                                        <thead className="sticky top-0 z-10 bg-white/[0.05] text-left text-white/60 backdrop-blur">
                                        <tr>
                                            <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide">Product ID</th>
                                            <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide">Qty</th>
                                            <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide">Action</th>
                                        </tr>
                                        </thead>

                                        <tbody className="divide-y divide-white/10">
                                        {filteredItems.length ? (
                                            filteredItems.map((it) => {
                                                const val = edit[it.productId] ?? String(it.qty ?? 0);
                                                const localErr = rowError[it.productId];
                                                const isOOS = Number(it.qty ?? 0) <= 0;
                                                const isBusy = busyRow === it.productId;

                                                return (
                                                    <motion.tr
                                                        key={it.id ?? it.productId}
                                                        initial={reduce ? false : { opacity: 0, y: 6 }}
                                                        animate={{ opacity: 1, y: 0 }}
                                                        transition={{ duration: 0.2 }}
                                                        className="hover:bg-white/[0.04]"
                                                    >
                                                        <td className="px-5 py-4">
                                                            <div className="flex items-center gap-2">
                                                                <div className="font-semibold text-white">{it.productId}</div>
                                                                {isOOS ? (
                                                                    <span className="rounded-full border border-amber-200/25 bg-amber-500/10 px-2 py-0.5 text-xs font-semibold text-amber-100">
                                      Out of stock
                                    </span>
                                                                ) : null}
                                                            </div>
                                                            <div className="mt-1 flex items-center gap-2 text-xs text-white/55">
                                                                <Hash className="h-3.5 w-3.5" />
                                                                <span>
                                    Doc ID:{" "}
                                                                    <span className="font-mono text-white/75">
                                      {`${rdcId ?? "{rdcId}"}_${it.productId}`}
                                    </span>
                                  </span>
                                                            </div>
                                                        </td>

                                                        <td className="px-5 py-4">
                                                            <QtyEditor
                                                                value={val}
                                                                error={localErr}
                                                                disabled={!rdcId || isBusy}
                                                                onChange={(next) => {
                                                                    setEdit((prev) => ({ ...prev, [it.productId]: next }));
                                                                    setRowError((prev) => ({ ...prev, [it.productId]: validateQty(next) }));
                                                                }}
                                                            />
                                                        </td>

                                                        <td className="px-5 py-4 text-right">
                                                            <motion.button
                                                                whileTap={{ scale: 0.98 }}
                                                                type="button"
                                                                onClick={() => saveRow(it.productId)}
                                                                disabled={isBusy || !rdcId || Boolean(localErr)}
                                                                className={cx(
                                                                    "inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-2 text-sm font-semibold shadow-sm",
                                                                    "transition motion-reduce:transition-none",
                                                                    isBusy || !rdcId || Boolean(localErr)
                                                                        ? "cursor-not-allowed border border-white/10 bg-white/5 text-white/40"
                                                                        : "border border-white/10 bg-white text-black hover:bg-white/90 focus:outline-none focus:ring-2 focus:ring-white/20"
                                                                )}
                                                            >
                                                                {isBusy ? (
                                                                    <>
                                                                        <CircleDashed className="h-4 w-4 animate-spin" />
                                                                        Saving…
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        <Save className="h-4 w-4" />
                                                                        Save
                                                                    </>
                                                                )}
                                                            </motion.button>
                                                        </td>
                                                    </motion.tr>
                                                );
                                            })
                                        ) : (
                                            <tr>
                                                <td colSpan={3} className="p-0">
                                                    <EmptyState
                                                        title={q.trim() ? "No results" : "No inventory yet"}
                                                        desc={
                                                            q.trim()
                                                                ? "Try a different product ID."
                                                                : "Add your first inventory item using the form on the right."
                                                        }
                                                    />
                                                </td>
                                            </tr>
                                        )}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            <div className="flex items-center justify-between gap-2 border-t border-white/10 px-5 py-3 text-xs text-white/60 sm:hidden">
                                <span>Swipe horizontally to see more</span>
                                <span className="font-medium text-white/80">{filteredItems.length} item(s)</span>
                            </div>
                        </div>
                    </div>

                    {/* Add / Upsert */}
                    <div className="lg:col-span-1">
                        <div className={cx(surface, "p-5")}>
                            <div>
                                <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                                    <PackagePlus className="h-4 w-4 text-white/80" />
                                    Add / Upsert item
                                </h2>
                                <p className="mt-1 text-xs text-white/70">
                                    Create a new inventory row (or update if it already exists).
                                </p>
                            </div>

                            <div className="mt-4 space-y-4">
                                <div className="space-y-1">
                                    <label className="text-sm font-medium text-white">Product ID</label>
                                    <input
                                        className="h-10 w-full rounded-2xl border border-white/10 bg-white/5 px-3 text-sm text-white shadow-sm outline-none transition placeholder:text-white/35 focus:border-white/20 focus:ring-2 focus:ring-white/10 motion-reduce:transition-none"
                                        placeholder="e.g., MIL400"
                                        value={newProductId}
                                        onChange={(e) => setNewProductId(e.target.value)}
                                        disabled={!rdcId || busyRow === "__new__"}
                                    />
                                    <div className="text-xs text-white/55">
                                        Must match the <span className="font-mono text-white/80">productId</span> used in orders.
                                    </div>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-sm font-medium text-white">Qty</label>
                                    <input
                                        className="h-10 w-full rounded-2xl border border-white/10 bg-white/5 px-3 text-sm text-white shadow-sm outline-none transition placeholder:text-white/35 focus:border-white/20 focus:ring-2 focus:ring-white/10 motion-reduce:transition-none"
                                        placeholder="e.g., 100"
                                        value={newQty}
                                        onChange={(e) => setNewQty(normalizeQtyInput(e.target.value))}
                                        inputMode="numeric"
                                        disabled={!rdcId || busyRow === "__new__"}
                                    />
                                    <div className="text-xs text-white/55">
                                        Use <span className="font-semibold text-white">0</span> to mark out of stock.
                                    </div>
                                </div>

                                <motion.button
                                    whileTap={{ scale: 0.98 }}
                                    type="button"
                                    onClick={addNewItem}
                                    disabled={!canSubmitNew || busyRow === "__new__"}
                                    className={cx(
                                        "inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-2 text-sm font-semibold shadow-sm",
                                        "transition motion-reduce:transition-none",
                                        !canSubmitNew || busyRow === "__new__"
                                            ? "cursor-not-allowed border border-white/10 bg-white/5 text-white/40"
                                            : "border border-white/10 bg-white text-black hover:bg-white/90 focus:outline-none focus:ring-2 focus:ring-white/20"
                                    )}
                                >
                                    {busyRow === "__new__" ? (
                                        <>
                                            <CircleDashed className="h-4 w-4 animate-spin" />
                                            Saving…
                                        </>
                                    ) : (
                                        <>
                                            <PackagePlus className="h-4 w-4" />
                                            Add / Update
                                        </>
                                    )}
                                </motion.button>

                                <div className="rounded-3xl border border-white/10 bg-black/20 p-4 text-xs text-white/75">
                                    <div className="flex items-center gap-2 font-semibold text-white">
                                        <Database className="h-4 w-4" />
                                        Doc ID format
                                    </div>
                                    <div className="mt-1">
                                        <span className="font-mono">{`{rdcId}_{productId}`}</span>
                                    </div>
                                    <div className="mt-2 text-white/70">
                                        Example:{" "}
                                        <span className="font-mono font-semibold text-white">
                      {rdcId ? `${rdcId}_MIL400` : "west_MIL400"}
                    </span>
                                    </div>
                                </div>

                                {!rdcId ? (
                                    <div className="rounded-3xl border border-amber-200/25 bg-amber-500/10 p-4 text-xs text-amber-50">
                                        Set <span className="font-mono font-semibold">rdcId</span> on your user profile to enable updates.
                                    </div>
                                ) : null}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <style jsx>{`
                @media (prefers-reduced-motion: reduce) {
                    :global(.animate-pulse) {
                        animation: none !important;
                    }
                }
            `}</style>
        </ProtectedRoute>
    );
}