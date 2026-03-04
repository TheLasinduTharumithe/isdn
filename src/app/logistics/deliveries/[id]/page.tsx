// src/app/logistics/deliveries/[id]/page.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
    ArrowLeft,
    ShieldCheck,
    Sparkles,
    RefreshCw,
    MapPin,
    Navigation,
    Truck,
    CheckCircle2,
    AlertTriangle,
    Info,
    Route,
    Radar,
    Home,
    Hash,
    Clock,
    ChevronRight,
} from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";

// ✅ Leaflet maps often require browser APIs -> load client-only
const MapView = dynamic(() => import("@/components/MapView"), {
    ssr: false,
    loading: () => (
        <div className="h-[420px] w-full animate-pulse rounded-3xl border border-white/10 bg-white/[0.06] shadow-[0_18px_60px_-30px_rgba(0,0,0,0.7)] backdrop-blur-xl motion-reduce:animate-none" />
    ),
});

import type { LatLng, MapMarker } from "@/components/MapView";

import { auth, db } from "@/lib/firebase";
import { getUserDoc } from "@/services/users.service";
import {
    getDeliveryById,
    updateDeliveryCurrentLocation,
    updateDeliveryStatus,
} from "@/services/deliveries.service";
import { getOrderById } from "@/services/orders.service";
import type { Delivery, Order, Rdc, DeliveryStatus } from "@/types";

/* ---------------- Helpers ---------------- */

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function requireAuth() {
    // ✅ Fix build error: auth may be typed Auth | null
    if (!auth) throw new Error("Firebase Auth is not initialized (auth is null).");
    return auth;
}

function normalizeParam(v: unknown) {
    if (Array.isArray(v)) return String(v[0] ?? "").trim();
    return String(v ?? "").trim();
}

function midpoint(a: LatLng, b: LatLng): LatLng {
    return { lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2 };
}

function compactId(id?: string) {
    if (!id) return "—";
    if (id.length <= 10) return id;
    return `${id.slice(0, 6)}…${id.slice(-4)}`;
}

function isLatLng(v: any): v is LatLng {
    return (
        v &&
        typeof v === "object" &&
        Number.isFinite(v.lat) &&
        Number.isFinite(v.lng)
    );
}

function statusTone(status?: string) {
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
    tone: "error" | "warn" | "success" | "info";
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
                        className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-white/80 hover:bg-white/10"
                    >
                        Dismiss
                    </button>
                ) : null}
            </div>
        </motion.div>
    );
}

function Skeleton() {
    return (
        <div className="space-y-4">
            <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-5 shadow-[0_18px_60px_-30px_rgba(0,0,0,0.7)] backdrop-blur-xl">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                        <div className="h-5 w-56 animate-pulse rounded bg-white/15 motion-reduce:animate-none" />
                        <div className="mt-2 h-4 w-80 animate-pulse rounded bg-white/10 motion-reduce:animate-none" />
                    </div>
                    <div className="h-9 w-28 animate-pulse rounded-2xl bg-white/12 motion-reduce:animate-none" />
                </div>

                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {Array.from({ length: 3 }).map((_, i) => (
                        <div
                            key={i}
                            className="rounded-3xl border border-white/10 bg-black/20 p-4"
                        >
                            <div className="h-3 w-20 animate-pulse rounded bg-white/12 motion-reduce:animate-none" />
                            <div className="mt-2 h-4 w-40 animate-pulse rounded bg-white/10 motion-reduce:animate-none" />
                        </div>
                    ))}
                </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-5 shadow-[0_18px_60px_-30px_rgba(0,0,0,0.7)] backdrop-blur-xl">
                <div className="h-[420px] w-full animate-pulse rounded-3xl bg-white/10 motion-reduce:animate-none" />
            </div>
        </div>
    );
}

type RdcDoc = Rdc & { id: string };

/* ---------------- Page ---------------- */

export default function LogisticsDeliveryLivePage() {
    const reduce = useReducedMotion();
    const params = useParams();
    const deliveryId = React.useMemo(
        () => normalizeParam((params as any)?.id),
        [params]
    );

    const [uid, setUid] = React.useState<string | null>(null);
    const [userRdcId, setUserRdcId] = React.useState<string | null>(null);

    const [loading, setLoading] = React.useState(true);
    const [busy, setBusy] = React.useState(false);

    const [error, setError] = React.useState<string | null>(null);
    const [info, setInfo] = React.useState<string | null>(null);

    const [delivery, setDelivery] = React.useState<Delivery | null>(null);
    const [order, setOrder] = React.useState<Order | null>(null);
    const [rdc, setRdc] = React.useState<RdcDoc | null>(null);

    const [lastRefreshedAt, setLastRefreshedAt] = React.useState<number | null>(
        null
    );

    const [trail, setTrail] = React.useState<LatLng[]>([]);
    const lastDriverKeyRef = React.useRef<string>("");

    // ✅ Auth listener (fixed: auth may be null)
    React.useEffect(() => {
        let unsub: (() => void) | null = null;
        try {
            const a = requireAuth();
            unsub = onAuthStateChanged(a, (u) => setUid(u?.uid ?? null));
        } catch (e: any) {
            // Auth not ready (or misconfigured)
            setError(e?.message ?? "Auth not initialized.");
            setUid(null);
        }
        return () => {
            if (unsub) unsub();
        };
    }, []);

    // Load user profile (rdcId)
    React.useEffect(() => {
        if (!uid) return;
        let mounted = true;

        (async () => {
            try {
                const u = await getUserDoc(uid);
                if (mounted) setUserRdcId(u?.rdcId ?? null);
            } catch {
                if (mounted) setUserRdcId(null);
            }
        })();

        return () => {
            mounted = false;
        };
    }, [uid]);

    const load = React.useCallback(
        async (opts?: { silent?: boolean }) => {
            if (!deliveryId) return;

            const silent = Boolean(opts?.silent);
            if (!silent) setLoading(true);

            setError(null);

            try {
                const del = await getDeliveryById(deliveryId);
                if (!del) {
                    setDelivery(null);
                    setOrder(null);
                    setRdc(null);
                    setError("Delivery not found.");
                    return;
                }

                const ord = await getOrderById((del as any).orderId);
                if (!ord) {
                    setDelivery(del);
                    setOrder(null);
                    setRdc(null);
                    setError("Related order not found.");
                    return;
                }

                // ✅ Fix duplicate id
                const rdcSnap = await getDoc(doc(db, "rdcs", (ord as any).rdcId));
                const rdcDoc: RdcDoc | null = rdcSnap.exists()
                    ? ({ ...(rdcSnap.data() as Rdc), id: rdcSnap.id } as RdcDoc)
                    : null;

                setDelivery(del);
                setOrder(ord);
                setRdc(rdcDoc);

                const dloc = (del as any)?.currentLocation as LatLng | undefined;
                if (isLatLng(dloc)) {
                    const key = `${dloc.lat.toFixed(6)},${dloc.lng.toFixed(6)}`;
                    if (lastDriverKeyRef.current !== key) {
                        lastDriverKeyRef.current = key;
                        setTrail((prev) => {
                            const next = prev.length ? [...prev] : [];
                            const last = next[next.length - 1];
                            const isSame =
                                last &&
                                Math.abs(last.lat - dloc.lat) < 1e-6 &&
                                Math.abs(last.lng - dloc.lng) < 1e-6;

                            if (!isSame) next.push({ lat: dloc.lat, lng: dloc.lng });
                            if (next.length > 120) next.splice(0, next.length - 120);
                            return next;
                        });
                    }
                }

                setLastRefreshedAt(Date.now());
            } catch (e: any) {
                setError(e?.message ?? "Failed to load delivery.");
            } finally {
                setLoading(false);
            }
        },
        [deliveryId]
    );

    React.useEffect(() => {
        let mounted = true;
        (async () => {
            if (!mounted) return;
            await load();
        })();
        return () => {
            mounted = false;
        };
    }, [load]);

    const canOperate = React.useMemo(() => {
        if (!delivery || !order) return false;
        const ordRdcId = (order as any)?.rdcId ?? null;
        if (userRdcId && ordRdcId && userRdcId !== ordRdcId) return false;
        return true;
    }, [delivery, order, userRdcId]);

    const updateMyLocation = async () => {
        setError(null);
        setInfo(null);

        if (!deliveryId) return;

        if (!("geolocation" in navigator)) {
            setError("Geolocation not supported by your browser.");
            return;
        }

        setBusy(true);
        try {
            const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
                navigator.geolocation.getCurrentPosition(resolve, reject, {
                    enableHighAccuracy: true,
                    timeout: 15000,
                    maximumAge: 0,
                });
            });

            const loc: LatLng = {
                lat: pos.coords.latitude,
                lng: pos.coords.longitude,
            };

            await updateDeliveryCurrentLocation(deliveryId, loc);
            setInfo(`Location updated: ${loc.lat.toFixed(5)}, ${loc.lng.toFixed(5)}`);
            await load({ silent: true });
        } catch (e: any) {
            const msg =
                e?.code === 1
                    ? "Location permission denied. Please allow location access."
                    : e?.code === 2
                        ? "Position unavailable. Try again."
                        : e?.code === 3
                            ? "Location timeout. Try again."
                            : e?.message ?? "Failed to get location.";
            setError(msg);
        } finally {
            setBusy(false);
        }
    };

    const setStatus = async (nextStatus: DeliveryStatus) => {
        if (!deliveryId) return;

        setError(null);
        setInfo(null);
        setBusy(true);
        try {
            await updateDeliveryStatus(deliveryId, nextStatus);
            setInfo(
                nextStatus === "OUT_FOR_DELIVERY"
                    ? "Delivery started."
                    : nextStatus === "DELIVERED"
                        ? "Marked as delivered."
                        : `Status updated: ${nextStatus}`
            );
            await load({ silent: true });
        } catch (e: any) {
            setError(e?.message ?? "Failed to update delivery status.");
        } finally {
            setBusy(false);
        }
    };

    const rdcLoc = (rdc as any)?.location ?? null;
    const customerLoc = (order as any)?.deliveryLocation ?? null;
    const driverLoc = (delivery as any)?.currentLocation ?? null;

    const markers: MapMarker[] = React.useMemo(() => {
        const list: MapMarker[] = [];

        if (isLatLng(rdcLoc)) {
            list.push({
                id: "rdc",
                position: rdcLoc,
                title: (rdc as any)?.name ? `RDC: ${(rdc as any).name}` : "RDC",
                description: (rdc as any)?.province
                    ? `Province: ${(rdc as any).province}`
                    : undefined,
            });
        }

        if (isLatLng(customerLoc)) {
            list.push({
                id: "customer",
                position: customerLoc,
                title: "Customer Delivery Location",
                description: (order as any)?.deliveryAddress ?? "Customer point",
            });
        }

        if (isLatLng(driverLoc)) {
            list.push({
                id: "driver",
                position: driverLoc,
                title: "Driver (You)",
                description: (delivery as any)?.status
                    ? `Status: ${(delivery as any).status}`
                    : "Live location",
            });
        }

        return list;
    }, [rdcLoc, customerLoc, driverLoc, rdc, order, delivery]);

    const center: LatLng = React.useMemo(() => {
        if (isLatLng(driverLoc)) return driverLoc;
        if (isLatLng(rdcLoc) && isLatLng(customerLoc)) return midpoint(rdcLoc, customerLoc);
        if (isLatLng(customerLoc)) return customerLoc;
        if (isLatLng(rdcLoc)) return rdcLoc;
        return { lat: 7.8731, lng: 80.7718 };
    }, [rdcLoc, customerLoc, driverLoc]);

    const path: LatLng[] | undefined = React.useMemo(() => {
        const pts: LatLng[] = [];
        if (isLatLng(rdcLoc)) pts.push(rdcLoc);

        if (trail.length >= 2) pts.push(...trail);
        else if (isLatLng(driverLoc)) pts.push(driverLoc);

        if (isLatLng(customerLoc)) pts.push(customerLoc);

        const cleaned: LatLng[] = [];
        for (const p of pts) {
            const last = cleaned[cleaned.length - 1];
            if (
                !last ||
                Math.abs(last.lat - p.lat) > 1e-9 ||
                Math.abs(last.lng - p.lng) > 1e-9
            ) {
                cleaned.push(p);
            }
        }
        return cleaned.length >= 2 ? cleaned : undefined;
    }, [rdcLoc, customerLoc, driverLoc, trail]);

    const status = (delivery as any)?.status as DeliveryStatus | undefined;

    const surface =
        "relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06] shadow-[0_18px_60px_-30px_rgba(0,0,0,0.7)] backdrop-blur-xl";

    const headerAnim = reduce
        ? {}
        : {
            initial: { opacity: 0, y: 12 },
            animate: { opacity: 1, y: 0 },
            transition: { duration: 0.45 },
        };

    const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        const el = e.currentTarget;
        const r = el.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width) * 100;
        const y = ((e.clientY - r.top) / r.height) * 100;
        el.style.setProperty("--x", `${x}%`);
        el.style.setProperty("--y", `${y}%`);
    };

    const lastRefreshedLabel = React.useMemo(() => {
        if (!lastRefreshedAt) return "—";
        const s = Math.max(0, Math.floor((Date.now() - lastRefreshedAt) / 1000));
        return `${s}s ago`;
    }, [lastRefreshedAt]);

    const canStart = canOperate && status === "PENDING";
    const canMarkDelivered =
        canOperate && (status === "OUT_FOR_DELIVERY" || status === "ASSIGNED");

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
                            Logistics • Delivery Live
                            <span className="ml-1 inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-white/70">
                <Sparkles className="h-3.5 w-3.5" />
                Premium UI
              </span>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-3">
                            <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                                Delivery live
                            </h1>
                            <StatusBadge status={status} />
                        </div>
                        <p className="mt-1 text-sm text-white/70">
                            Update your live location and manage delivery status (manual refresh only).
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => load({ silent: true })}
                            className={cx(
                                "inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-sm font-semibold shadow-sm",
                                "transition motion-reduce:transition-none",
                                "border-white/10 bg-white/[0.08] text-white hover:bg-white/[0.12]"
                            )}
                        >
                            <RefreshCw className={cx("h-4 w-4", loading ? "animate-spin" : "")} />
                            Refresh
                            <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] font-semibold text-white/70">
                <Clock className="h-3.5 w-3.5" />
                                {lastRefreshedLabel}
              </span>
                        </button>

                        <Link
                            href="/logistics/deliveries"
                            className={cx(
                                "inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-white/85 shadow-sm",
                                "transition hover:bg-white/10 motion-reduce:transition-none"
                            )}
                        >
                            <ArrowLeft className="h-4 w-4" />
                            Back
                        </Link>
                    </div>
                </motion.div>

                {/* Notices */}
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

                <AnimatePresence>
                    {info ? (
                        <Callout
                            tone="success"
                            title="Done"
                            message={info}
                            onClose={() => setInfo(null)}
                        />
                    ) : null}
                </AnimatePresence>

                {loading ? (
                    <Skeleton />
                ) : (
                    <div className="grid gap-4 lg:grid-cols-12">
                        {/* Left */}
                        <div className="lg:col-span-5 space-y-4">
                            {!canOperate ? (
                                <Callout
                                    tone="warn"
                                    title="Access limited"
                                    message="You may not have access to operate this delivery (RDC mismatch or missing data)."
                                />
                            ) : null}

                            <div className={cx(surface, "p-5")}>
                                <div
                                    aria-hidden
                                    className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 hover:opacity-100"
                                    style={{
                                        background:
                                            "radial-gradient(650px circle at var(--x,50%) var(--y,50%), rgba(255,255,255,0.10), transparent 55%)",
                                    }}
                                />
                                <div className="relative flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2 text-sm font-semibold text-white">
                                            <Radar className="h-4 w-4 text-white/80" />
                                            Summary
                                        </div>
                                        <div className="mt-1 text-xs text-white/70">
                                            Manual refresh • Last refresh{" "}
                                            <span className="font-semibold text-white">{lastRefreshedLabel}</span>
                                        </div>
                                    </div>

                                    <div className="hidden sm:block">
                                        <StatusBadge status={status} />
                                    </div>
                                </div>

                                <div className="relative mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                                    <div className="rounded-3xl border border-white/10 bg-black/20 p-4">
                                        <div className="flex items-center gap-2 text-xs font-semibold text-white/60">
                                            <Hash className="h-3.5 w-3.5" />
                                            Delivery
                                        </div>
                                        <div className="mt-1 truncate text-sm font-semibold text-white">
                                            {compactId((delivery as any)?.id)}
                                        </div>
                                    </div>

                                    <div className="rounded-3xl border border-white/10 bg-black/20 p-4">
                                        <div className="flex items-center gap-2 text-xs font-semibold text-white/60">
                                            <Home className="h-3.5 w-3.5" />
                                            Order
                                        </div>
                                        <div className="mt-1 truncate text-sm font-semibold text-white">
                                            {compactId((delivery as any)?.orderId)}
                                        </div>
                                    </div>

                                    <div className="rounded-3xl border border-white/10 bg-black/20 p-4">
                                        <div className="flex items-center gap-2 text-xs font-semibold text-white/60">
                                            <Truck className="h-3.5 w-3.5" />
                                            RDC
                                        </div>
                                        <div className="mt-1 truncate text-sm font-semibold text-white">
                                            {(order as any)?.rdcId ?? "—"}
                                        </div>
                                    </div>
                                </div>

                                <div className="relative mt-5 space-y-3">
                                    <div className="grid gap-2 sm:grid-cols-3">
                                        <motion.button
                                            whileTap={{ scale: 0.98 }}
                                            type="button"
                                            onClick={updateMyLocation}
                                            disabled={busy || !canOperate}
                                            className={cx(
                                                "inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold shadow-sm",
                                                "transition motion-reduce:transition-none",
                                                busy || !canOperate
                                                    ? "cursor-not-allowed border border-white/10 bg-white/5 text-white/40"
                                                    : "border border-white/10 bg-white text-black hover:bg-white/90"
                                            )}
                                            title="Get current GPS location and update Firestore"
                                        >
                                            <MapPin className="h-4 w-4" />
                                            {busy ? "Updating…" : "Update location"}
                                        </motion.button>

                                        <motion.button
                                            whileTap={{ scale: 0.98 }}
                                            type="button"
                                            onClick={() => setStatus("OUT_FOR_DELIVERY")}
                                            disabled={busy || !canStart}
                                            className={cx(
                                                "inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold shadow-sm",
                                                "transition motion-reduce:transition-none",
                                                busy || !canStart
                                                    ? "cursor-not-allowed border-white/10 bg-white/5 text-white/40"
                                                    : "border-cyan-200/25 bg-cyan-500/10 text-cyan-50 hover:bg-cyan-500/15"
                                            )}
                                            title="Move status to OUT_FOR_DELIVERY"
                                        >
                                            <Navigation className="h-4 w-4" />
                                            Start
                                        </motion.button>

                                        <motion.button
                                            whileTap={{ scale: 0.98 }}
                                            type="button"
                                            onClick={() => setStatus("DELIVERED")}
                                            disabled={busy || !canMarkDelivered}
                                            className={cx(
                                                "inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold shadow-sm",
                                                "transition motion-reduce:transition-none",
                                                busy || !canMarkDelivered
                                                    ? "cursor-not-allowed border-white/10 bg-white/5 text-white/40"
                                                    : "border-emerald-200/25 bg-emerald-500/10 text-emerald-50 hover:bg-emerald-500/15"
                                            )}
                                            title="Mark this delivery as delivered"
                                        >
                                            <CheckCircle2 className="h-4 w-4" />
                                            Delivered
                                        </motion.button>
                                    </div>

                                    <div className="rounded-3xl border border-white/10 bg-black/20 p-4">
                                        <div className="flex items-center justify-between gap-3">
                                            <div className="min-w-0">
                                                <div className="text-xs font-semibold text-white/80">
                                                    Driver location
                                                </div>
                                                <div className="mt-1 text-sm text-white/75">
                                                    {isLatLng(driverLoc) ? (
                                                        <>
                              <span className="font-semibold text-white">
                                {driverLoc.lat.toFixed(5)}, {driverLoc.lng.toFixed(5)}
                              </span>
                                                            <span className="ml-2 text-xs text-white/55">
                                {trail.length >= 2
                                    ? `• Trail points: ${trail.length}`
                                    : "• No movement trail yet"}
                              </span>
                                                        </>
                                                    ) : (
                                                        "No driver location yet. Click “Update location”."
                                                    )}
                                                </div>
                                            </div>

                                            <div className="hidden sm:flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-white/75">
                                                <Route className="h-4 w-4" />
                                                Trail
                                            </div>
                                        </div>

                                        <div className="mt-3 text-xs text-white/55">
                                            Tip: For a live moving trail, press “Update location” periodically.
                                        </div>
                                    </div>

                                    {!isLatLng(customerLoc) ? (
                                        <Callout
                                            tone="warn"
                                            title="Missing customer location"
                                            message="This order has no deliveryLocation (lat/lng). Add it to the order to show customer marker."
                                        />
                                    ) : null}

                                    {!isLatLng(rdcLoc) ? (
                                        <Callout
                                            tone="warn"
                                            title="Missing RDC location"
                                            message={`RDC location not found. Create rdcs/${(order as any)?.rdcId} with a location field to show the RDC marker.`}
                                        />
                                    ) : null}
                                </div>
                            </div>

                            <div className={cx(surface, "p-5")}>
                                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                                    <MapPin className="h-4 w-4 text-white/80" />
                                    Destination
                                </div>
                                <div className="mt-2 text-sm text-white/75">
                                    {(order as any)?.deliveryAddress?.trim()
                                        ? (order as any).deliveryAddress
                                        : "No delivery address provided."}
                                </div>
                                {isLatLng(customerLoc) ? (
                                    <div className="mt-2 text-xs text-white/60">
                                        Lat/Lng: {customerLoc.lat.toFixed(5)}, {customerLoc.lng.toFixed(5)}
                                    </div>
                                ) : null}
                            </div>
                        </div>

                        {/* Right */}
                        <div className="lg:col-span-7">
                            <div className={cx(surface, "p-0")}>
                                <div className="border-b border-white/10 px-5 py-4">
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <div className="flex items-center gap-2 text-sm font-semibold text-white">
                                                <Route className="h-4 w-4 text-white/80" />
                                                Live map
                                            </div>
                                            <div className="mt-1 text-xs text-white/70">
                                                Showing RDC → driver movement → customer (manual refresh).
                                            </div>
                                        </div>

                                        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-white/75">
                                            <ChevronRight className="h-4 w-4" />
                                            Open markers for details
                                        </div>
                                    </div>
                                </div>

                                <div className="p-4">
                                    <MapView center={center} markers={markers} path={path} />
                                </div>
                            </div>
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