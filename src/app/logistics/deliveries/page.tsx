// src/app/logistics/deliveries/page.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import { collection, getDocs, limit, query, where } from "firebase/firestore";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
    Truck,
    MapPin,
    Activity,
    RefreshCw,
    Sparkles,
    ShieldCheck,
    AlertTriangle,
    Info,
    CheckCircle2,
    X,
    ChevronRight,
    Radar,
    Boxes,
    Filter as FilterIcon,
    CircleDashed,
    Route,
} from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";

import { auth, db } from "@/lib/firebase";
import { getUserDoc } from "@/services/users.service";
import { listDeliveriesByRdc } from "@/services/deliveries.service";
import type { Delivery } from "@/types";

type DeliveryDoc = Delivery & { id: string };
type LatLng = { lat: number; lng: number };

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function compactId(id?: string) {
    if (!id) return "—";
    if (id.length <= 10) return id;
    return `${id.slice(0, 6)}…${id.slice(-4)}`;
}

function isLatLng(v: unknown): v is LatLng {
    if (!v || typeof v !== "object") return false;
    const obj = v as any;
    return Number.isFinite(obj.lat) && Number.isFinite(obj.lng);
}

function statusTone(status?: string) {
    // Dark/glass friendly tones
    switch (status) {
        case "DELIVERED":
            return "border-emerald-200/25 bg-emerald-500/10 text-emerald-50";
        case "OUT_FOR_DELIVERY":
            return "border-cyan-200/25 bg-cyan-500/10 text-cyan-50";
        case "ASSIGNED":
            return "border-violet-200/25 bg-violet-500/10 text-violet-50";
        case "FAILED":
            return "border-rose-200/25 bg-rose-500/10 text-rose-50";
        case "PENDING":
            return "border-amber-200/25 bg-amber-500/10 text-amber-50";
        default:
            return "border-white/10 bg-white/5 text-white/75";
    }
}

function StatusBadge({ status }: { status?: string }) {
    const dot =
        status === "DELIVERED"
            ? "bg-emerald-400"
            : status === "OUT_FOR_DELIVERY"
                ? "bg-cyan-400"
                : status === "ASSIGNED"
                    ? "bg-violet-400"
                    : status === "FAILED"
                        ? "bg-rose-400"
                        : status === "PENDING"
                            ? "bg-amber-400"
                            : "bg-white/40";

    return (
        <span
            className={cx(
                "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-wide",
                statusTone(status)
            )}
            title={status || "UNKNOWN"}
        >
      <span className={cx("h-2 w-2 rounded-full", dot)} />
            {status || "UNKNOWN"}
    </span>
    );
}

function Callout({
                     tone,
                     title,
                     message,
                     onClose,
                 }: {
    tone: "error" | "warn" | "info" | "success";
    title: string;
    message: string;
    onClose?: () => void;
}) {
    const styles =
        tone === "error"
            ? "border-rose-200/25 bg-rose-500/10 text-rose-50"
            : tone === "warn"
                ? "border-amber-200/25 bg-amber-500/10 text-amber-50"
                : tone === "success"
                    ? "border-emerald-200/25 bg-emerald-500/10 text-emerald-50"
                    : "border-sky-200/25 bg-sky-500/10 text-sky-50";

    const Icon =
        tone === "error"
            ? AlertTriangle
            : tone === "warn"
                ? Info
                : tone === "success"
                    ? CheckCircle2
                    : Info;

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            className={cx(
                "relative overflow-hidden rounded-3xl border p-4 text-sm shadow-[0_18px_60px_-30px_rgba(0,0,0,0.7)] backdrop-blur-xl",
                styles
            )}
        >
            <div
                aria-hidden
                className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-3xl"
            />
            <div className="relative flex items-start gap-2">
                <Icon className="mt-0.5 h-4 w-4" />
                <div className="min-w-0 flex-1">
                    <div className="font-semibold">{title}</div>
                    <p className="mt-1 opacity-90">{message}</p>
                </div>
                {onClose ? (
                    <button
                        type="button"
                        onClick={onClose}
                        className="inline-flex items-center gap-1 rounded-2xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-white/75 hover:bg-white/10"
                        aria-label="Dismiss"
                    >
                        <X className="h-3.5 w-3.5" />
                        Close
                    </button>
                ) : null}
            </div>
        </motion.div>
    );
}

function SkeletonCard() {
    return (
        <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-4 shadow-[0_18px_60px_-30px_rgba(0,0,0,0.7)] backdrop-blur-xl">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                    <div className="h-4 w-36 animate-pulse rounded bg-white/15 motion-reduce:animate-none" />
                    <div className="mt-2 h-3 w-52 animate-pulse rounded bg-white/10 motion-reduce:animate-none" />
                    <div className="mt-2 h-3 w-40 animate-pulse rounded bg-white/10 motion-reduce:animate-none" />
                </div>
                <div className="h-7 w-28 animate-pulse rounded-full bg-white/12 motion-reduce:animate-none" />
            </div>
            <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-3">
                <div className="h-3 w-32 animate-pulse rounded bg-white/15 motion-reduce:animate-none" />
                <div className="mt-2 h-3 w-44 animate-pulse rounded bg-white/10 motion-reduce:animate-none" />
            </div>
            <div className="mt-4 h-10 w-32 animate-pulse rounded-2xl bg-white/15 motion-reduce:animate-none" />
        </div>
    );
}

const FILTERS = [
    { key: "ALL", label: "All" },
    { key: "PENDING", label: "Pending" },
    { key: "ASSIGNED", label: "Assigned" },
    { key: "OUT_FOR_DELIVERY", label: "Out for delivery" },
    { key: "DELIVERED", label: "Delivered" },
    { key: "FAILED", label: "Failed" },
] as const;

type FilterKey = (typeof FILTERS)[number]["key"];
type LoadMode = "RDC" | "DRIVER" | "ALL" | "NONE";

export default function LogisticsDeliveriesPage() {
    const reduce = useReducedMotion();

    const [uid, setUid] = React.useState<string | null>(null);
    const [rdcId, setRdcId] = React.useState<string | null>(null);

    const [loading, setLoading] = React.useState(true);
    const [refreshing, setRefreshing] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);

    const [deliveries, setDeliveries] = React.useState<DeliveryDoc[]>([]);
    const [filter, setFilter] = React.useState<FilterKey>("ALL");

    // Diagnostics
    const [loadMode, setLoadMode] = React.useState<LoadMode>("NONE");
    const [globalDeliveriesCount, setGlobalDeliveriesCount] = React.useState<number | null>(null);

    // ✅ FIX: auth can be Auth | null in your project → guard before subscribing
    React.useEffect(() => {
        let mounted = true;

        if (!auth) {
            // If auth isn't initialized/typed as nullable, avoid crashing build and show empty state.
            setUid(null);
            setRdcId(null);
            setLoading(false);
            return;
        }

        const unsub = onAuthStateChanged(auth, async (u) => {
            if (!mounted) return;

            setUid(u?.uid ?? null);

            if (!u) {
                setRdcId(null);
                setLoading(false);
                return;
            }

            try {
                const docu = await getUserDoc(u.uid);
                if (!mounted) return;
                setRdcId(docu?.rdcId ?? null);
            } catch {
                if (!mounted) return;
                setRdcId(null);
            } finally {
                if (!mounted) return;
                setLoading(false);
            }
        });

        return () => {
            mounted = false;
            unsub();
        };
    }, []);

    const peekGlobalCount = React.useCallback(async () => {
        try {
            const q0 = query(collection(db, "deliveries"), limit(50));
            const snaps = await getDocs(q0);
            setGlobalDeliveriesCount(snaps.size);
        } catch {
            setGlobalDeliveriesCount(null);
        }
    }, []);

    const load = React.useCallback(
        async (opts?: { silent?: boolean }) => {
            setError(null);

            const silent = Boolean(opts?.silent);
            if (silent) setRefreshing(true);
            else setLoading(true);

            try {
                if (rdcId) {
                    // listDeliveriesByRdc should already return docs with id, but we keep typing safe.
                    const list = (await listDeliveriesByRdc(rdcId)) as DeliveryDoc[];
                    setDeliveries(list);
                    setLoadMode("RDC");
                    await peekGlobalCount();
                    return;
                }

                if (uid) {
                    const qDriver = query(
                        collection(db, "deliveries"),
                        where("driverId", "==", uid),
                        limit(200)
                    );
                    const snaps = await getDocs(qDriver);

                    // ✅ safe mapping (id applied last)
                    const list: DeliveryDoc[] = snaps.docs.map((d) => ({
                        ...(d.data() as Delivery),
                        id: d.id,
                    }));

                    setDeliveries(list);
                    setLoadMode("DRIVER");
                    await peekGlobalCount();
                    return;
                }

                setDeliveries([]);
                setLoadMode("NONE");
                await peekGlobalCount();
            } catch (e: any) {
                setError(e?.message ?? "Failed to load deliveries.");
                setDeliveries([]);
                setLoadMode("NONE");
                await peekGlobalCount();
            } finally {
                setLoading(false);
                setRefreshing(false);
            }
        },
        [rdcId, uid, peekGlobalCount]
    );

    React.useEffect(() => {
        load();
    }, [load]);

    const filtered = React.useMemo(() => {
        if (filter === "ALL") return deliveries;
        return deliveries.filter((d) => (d.status || "PENDING") === filter);
    }, [deliveries, filter]);

    const counts = React.useMemo(() => {
        const map: Record<string, number> = {};
        for (const d of deliveries) {
            const s = d.status || "PENDING";
            map[s] = (map[s] || 0) + 1;
        }
        return map;
    }, [deliveries]);

    const missingRdcId = !rdcId && !loading;

    const surface =
        "relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06] shadow-[0_18px_60px_-30px_rgba(0,0,0,0.7)] backdrop-blur-xl";

    const headerAnim = reduce
        ? {}
        : { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.45 } };

    const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        const el = e.currentTarget;
        const r = el.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width) * 100;
        const y = ((e.clientY - r.top) / r.height) * 100;
        el.style.setProperty("--x", `${x}%`);
        el.style.setProperty("--y", `${y}%`);
    };

    return (
        <ProtectedRoute allowRoles={["logistics"]}>
            <div onPointerMove={onPointerMove} className="relative space-y-6 text-white">
                {/* Premium background */}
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
                            Logistics • Deliveries
                            <span className="ml-1 inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-white/70">
                <Sparkles className="h-3.5 w-3.5" />
                Premium UI
              </span>
                        </div>

                        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                            Deliveries
                        </h1>
                        <p className="mt-1 text-sm text-white/70">
                            Open a delivery to view details and update live location.
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => load({ silent: true })}
                            disabled={loading || refreshing}
                            className={cx(
                                "inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-sm font-semibold shadow-sm",
                                "transition motion-reduce:transition-none",
                                loading || refreshing
                                    ? "cursor-not-allowed border-white/10 bg-white/5 text-white/40"
                                    : "border-white/10 bg-white/[0.08] text-white hover:bg-white/[0.12]"
                            )}
                            aria-busy={loading || refreshing}
                        >
                            <RefreshCw className={cx("h-4 w-4", refreshing ? "animate-spin" : "")} />
                            {refreshing ? "Refreshing…" : "Refresh"}
                        </button>
                    </div>
                </motion.div>

                {/* Alerts */}
                {missingRdcId ? (
                    <Callout
                        tone="warn"
                        title="RDC ID missing for this Logistics user"
                        message={`Your logistics account has no rdcId, so the app can't list by RDC. Set Firestore: users/${
                            uid ?? "{uid}"
                        } (field: rdcId = "west" etc). A fallback list (driverId==uid) is shown if any.`}
                    />
                ) : null}

                <AnimatePresence>
                    {error ? (
                        <Callout
                            tone="error"
                            title="Something went wrong"
                            message={error}
                            onClose={() => setError(null)}
                        />
                    ) : null}
                </AnimatePresence>

                {/* Diagnostics */}
                {!loading ? (
                    <div className={cx(surface, "p-4")}>
                        <div
                            aria-hidden
                            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 hover:opacity-100"
                            style={{
                                background:
                                    "radial-gradient(650px circle at var(--x,50%) var(--y,50%), rgba(255,255,255,0.10), transparent 55%)",
                            }}
                        />
                        <div className="relative flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-sm font-semibold text-white">
                                <Radar className="h-4 w-4 text-white/80" />
                                Diagnostics
                            </div>
                            <button
                                type="button"
                                onClick={peekGlobalCount}
                                className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-white/80 hover:bg-white/10"
                            >
                                Re-check
                            </button>
                        </div>

                        <div className="relative mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                            <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
                                <div className="text-xs font-semibold text-white/60">Your rdcId</div>
                                <div className="mt-1 font-mono text-sm text-white">{rdcId ?? "—"}</div>
                            </div>

                            <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
                                <div className="text-xs font-semibold text-white/60">Load mode</div>
                                <div className="mt-1 text-sm font-semibold text-white">
                                    {loadMode === "RDC"
                                        ? "By RDC"
                                        : loadMode === "DRIVER"
                                            ? "By Driver"
                                            : loadMode === "ALL"
                                                ? "All"
                                                : "None"}
                                </div>
                            </div>

                            <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
                                <div className="text-xs font-semibold text-white/60">Deliveries exist?</div>
                                <div className="mt-1 text-sm font-semibold text-white">
                                    {globalDeliveriesCount === null ? "Unknown" : globalDeliveriesCount > 0 ? "Yes" : "No"}
                                </div>
                                <div className="mt-1 text-xs text-white/60">
                                    {globalDeliveriesCount === null
                                        ? "Could not check (rules/network)."
                                        : `Seen (sample): ${globalDeliveriesCount}`}
                                </div>
                            </div>
                        </div>

                        {globalDeliveriesCount === 0 ? (
                            <div className="relative mt-3 rounded-2xl border border-amber-200/25 bg-amber-500/10 p-3 text-amber-50">
                                <div className="flex items-start gap-2">
                                    <AlertTriangle className="mt-0.5 h-4 w-4" />
                                    <div className="min-w-0">
                                        <div className="font-semibold">No delivery documents found</div>
                                        <div className="mt-1 text-sm opacity-90">
                                            Your list will be empty until a document is created in the{" "}
                                            <span className="font-mono">deliveries</span> collection.
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ) : null}
                    </div>
                ) : null}

                {/* Filters + Tips */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    <div className="lg:col-span-8">
                        <div className={cx(surface, "p-4")}>
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                                        <FilterIcon className="h-4 w-4 text-white/80" />
                                        Status filter
                                    </div>
                                    <div className="mt-1 text-xs text-white/70">
                                        Showing <span className="font-semibold text-white">{filtered.length}</span> of{" "}
                                        <span className="font-semibold text-white">{deliveries.length}</span> delivery(ies)
                                        {filter !== "ALL" ? (
                                            <>
                                                {" "}
                                                • Filter: <span className="font-semibold text-white">{filter}</span>
                                            </>
                                        ) : null}
                                    </div>
                                </div>

                                <div className="flex flex-wrap gap-2">
                                    {FILTERS.map((f) => {
                                        const isActive = filter === f.key;
                                        const count = f.key === "ALL" ? deliveries.length : counts[f.key] || 0;

                                        return (
                                            <motion.button
                                                key={f.key}
                                                whileTap={{ scale: 0.98 }}
                                                type="button"
                                                onClick={() => setFilter(f.key)}
                                                className={cx(
                                                    "inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold",
                                                    "transition motion-reduce:transition-none",
                                                    isActive
                                                        ? "border-white/10 bg-white text-black"
                                                        : "border-white/10 bg-white/5 text-white/80 hover:bg-white/10"
                                                )}
                                            >
                                                <span>{f.label}</span>
                                                <span
                                                    className={cx(
                                                        "rounded-full px-2 py-0.5 text-[11px]",
                                                        isActive ? "bg-black/10 text-black" : "bg-white/10 text-white/80"
                                                    )}
                                                >
                          {count}
                        </span>
                                            </motion.button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="lg:col-span-4">
                        <div className={cx(surface, "p-4")}>
                            <div className="flex items-center gap-2 text-sm font-semibold text-white">
                                <Sparkles className="h-4 w-4 text-white/80" />
                                Quick tips
                            </div>
                            <ul className="mt-2 space-y-1 text-sm text-white/70">
                                <li>• Open a card to see full details.</li>
                                <li>• Location shows only after first GPS update.</li>
                                <li>• Ensure deliveries are created when RDC packs orders.</li>
                                <li>
                                    • Logistics user must have correct{" "}
                                    <span className="font-mono text-white/85">rdcId</span> in users doc.
                                </li>
                            </ul>
                        </div>
                    </div>
                </div>

                {/* List */}
                {loading ? (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {Array.from({ length: 6 }).map((_, i) => (
                            <SkeletonCard key={i} />
                        ))}
                    </div>
                ) : filtered.length ? (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {filtered.map((d, idx) => {
                            const rawLoc = (d as any).currentLocation;
                            const loc = isLatLng(rawLoc) ? rawLoc : null;

                            return (
                                <motion.div
                                    key={d.id}
                                    initial={reduce ? false : { opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.25, delay: Math.min(idx * 0.03, 0.18) }}
                                >
                                    <Link
                                        href={`/logistics/deliveries/${d.id}`}
                                        className={cx(
                                            "group block",
                                            "relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06] p-4",
                                            "shadow-[0_18px_60px_-30px_rgba(0,0,0,0.7)] backdrop-blur-xl",
                                            "transition hover:-translate-y-0.5 hover:bg-white/[0.08] motion-reduce:hover:translate-y-0 motion-reduce:transition-none"
                                        )}
                                    >
                                        <div aria-hidden className="pointer-events-none absolute -left-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-3xl" />

                                        <div className="relative flex items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2 text-xs font-medium text-white/55">
                                                    <Truck className="h-3.5 w-3.5" />
                                                    Delivery
                                                </div>
                                                <div className="mt-0.5 truncate text-sm font-semibold text-white">
                                                    {compactId(d.id)}
                                                </div>

                                                <div className="mt-2 space-y-1 text-sm text-white/70">
                                                    <div className="truncate">
                                                        <span className="font-medium text-white/85">Order:</span>{" "}
                                                        {compactId((d as any).orderId)}
                                                    </div>
                                                    <div className="truncate">
                                                        <span className="font-medium text-white/85">RDC:</span>{" "}
                                                        {(d as any).rdcId || "—"}
                                                    </div>
                                                </div>
                                            </div>

                                            <StatusBadge status={(d as any).status} />
                                        </div>

                                        <div className="relative mt-4 rounded-2xl border border-white/10 bg-black/20 p-3">
                                            {loc ? (
                                                <>
                                                    <div className="flex items-center gap-2 text-xs font-semibold text-white/85">
                                                        <MapPin className="h-3.5 w-3.5" />
                                                        Last location
                                                    </div>
                                                    <div className="mt-1 text-xs text-white/65">
                                                        {loc.lat.toFixed(5)}, {loc.lng.toFixed(5)}
                                                    </div>
                                                </>
                                            ) : (
                                                <div className="flex items-center gap-2 text-sm text-white/70">
                                                    <Activity className="h-4 w-4 text-white/60" />
                                                    No live location yet.
                                                </div>
                                            )}
                                        </div>

                                        <div className="relative mt-4 inline-flex w-full items-center justify-between">
                      <span className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-semibold text-white/85 group-hover:bg-white/10">
                        <Route className="h-4 w-4" />
                        Open details
                      </span>
                                            <ChevronRight className="h-5 w-5 text-white/50 transition-transform group-hover:translate-x-0.5 group-hover:text-white/70" />
                                        </div>
                                    </Link>
                                </motion.div>
                            );
                        })}
                    </div>
                ) : (
                    <div className={cx(surface, "p-10 text-center")}>
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-3xl border border-white/10 bg-white/5">
                            <Boxes className="h-5 w-5 text-white/70" />
                        </div>
                        <div className="mt-4 text-sm font-semibold text-white">No deliveries found</div>
                        <div className="mt-1 text-sm text-white/70">
                            {filter === "ALL"
                                ? "No deliveries exist for this RDC yet."
                                : "No deliveries match the selected status filter."}
                        </div>

                        <div className="mt-5 flex flex-col items-center justify-center gap-2 sm:flex-row">
                            <motion.button
                                whileTap={{ scale: 0.98 }}
                                type="button"
                                onClick={() => setFilter("ALL")}
                                className="inline-flex items-center justify-center rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-white/85 shadow-sm hover:bg-white/10"
                            >
                                Clear filter
                            </motion.button>
                            <motion.button
                                whileTap={{ scale: 0.98 }}
                                type="button"
                                onClick={() => load({ silent: true })}
                                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white px-4 py-2 text-sm font-semibold text-black shadow-sm hover:bg-white/90"
                            >
                                {refreshing ? (
                                    <CircleDashed className="h-4 w-4 animate-spin" />
                                ) : (
                                    <RefreshCw className="h-4 w-4" />
                                )}
                                Refresh
                            </motion.button>
                        </div>
                    </div>
                )}

                <style jsx>{`
                    @media (prefers-reduced-motion: reduce) {
                        :global(.animate-pulse) {
                            animation: none !important;
                        }
                    }
                `}</style>
            </div>
        </ProtectedRoute>
    );
}