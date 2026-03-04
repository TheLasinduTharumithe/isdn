// src/app/customer/tracking/[id]/page.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useParams, useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

import { motion, AnimatePresence } from "framer-motion";
import {
    ArrowLeft,
    BadgeCheck,
    CheckCircle2,
    ChevronRight,
    Crosshair,
    Eye,
    Info,
    Loader2,
    MapPin,
    Navigation,
    Package,
    RefreshCw,
    ShieldCheck,
    Sparkles,
    Truck,
    User,
    Warehouse,
    XCircle,
} from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";

import { auth, db } from "@/lib/firebase";
import { getOrderById } from "@/services/orders.service";
import { getDeliveriesByOrder } from "@/services/deliveries.service";
import type { Order, Delivery, Rdc } from "@/types";
import type { LatLng, MapMarker } from "@/components/MapView";

/* ---------------- Dynamic Map ---------------- */

const MapView = dynamic(() => import("@/components/MapView"), {
    ssr: false,
    loading: () => (
        <div className="h-[520px] w-full overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06] shadow-[0_22px_90px_-52px_rgba(0,0,0,0.85)] backdrop-blur-xl">
            <div className="h-full w-full animate-pulse">
                <div className="h-full w-full bg-white/10" />
            </div>
        </div>
    ),
});

/* ---------------- Helpers ---------------- */

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function normalizeParam(v: unknown) {
    if (Array.isArray(v)) return String(v[0] ?? "").trim();
    return String(v ?? "").trim();
}

function midpoint(a: LatLng, b: LatLng): LatLng {
    return { lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2 };
}

function formatStatusLabel(s?: string | null) {
    if (!s) return "Unknown";
    return String(s)
        .replace(/_/g, " ")
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase());
}

function kmFromLatLng(a?: LatLng | null, b?: LatLng | null) {
    if (!a || !b) return null;
    const R = 6371;
    const dLat = ((b.lat - a.lat) * Math.PI) / 180;
    const dLng = ((b.lng - a.lng) * Math.PI) / 180;
    const la1 = (a.lat * Math.PI) / 180;
    const la2 = (b.lat * Math.PI) / 180;

    const x =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);

    const c = 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
    return R * c;
}

function formatKm(n?: number | null) {
    if (n == null || !Number.isFinite(n)) return "—";
    if (n < 1) return `${Math.round(n * 1000)} m`;
    return `${n.toFixed(1)} km`;
}

/* ---------------- Motion ---------------- */

const fadeUp = {
    hidden: { opacity: 0, y: 14, filter: "blur(8px)" },
    show: { opacity: 1, y: 0, filter: "blur(0px)" },
};

const stagger = {
    hidden: {},
    show: { transition: { staggerChildren: 0.08, delayChildren: 0.02 } },
};

/* ---------------- Inline UI ---------------- */

function GlassCard({
                       title,
                       subtitle,
                       right,
                       children,
                       className,
                   }: {
    title?: string;
    subtitle?: string;
    right?: React.ReactNode;
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <section
            className={cx(
                "relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06] backdrop-blur-xl",
                "shadow-[0_22px_90px_-52px_rgba(0,0,0,0.85)] ring-1 ring-white/5",
                className
            )}
        >
            <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-cyan-500/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-28 -left-28 h-72 w-72 rounded-full bg-indigo-500/10 blur-3xl" />

            {(title || subtitle || right) && (
                <header className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 px-6 py-5">
                    <div>
                        {title ? <h2 className="text-sm font-semibold text-white/90">{title}</h2> : null}
                        {subtitle ? <p className="mt-1 text-xs text-white/55">{subtitle}</p> : null}
                    </div>
                    {right ? <div className="shrink-0">{right}</div> : null}
                </header>
            )}

            <div className="px-6 py-5">{children}</div>
        </section>
    );
}

type PillTone = "neutral" | "success" | "warning" | "info";

function Pill({
                  icon: Icon,
                  label,
                  tone = "neutral",
              }: {
    icon?: React.ComponentType<{ className?: string }>;
    label: string;
    tone?: PillTone;
}) {
    const cls =
        tone === "success"
            ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-100"
            : tone === "warning"
                ? "border-amber-500/20 bg-amber-500/10 text-amber-100"
                : tone === "info"
                    ? "border-sky-500/20 bg-sky-500/10 text-sky-100"
                    : "border-white/10 bg-white/[0.05] text-white/75";

    return (
        <span className={cx("inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold", cls)}>
      {Icon ? <Icon className="h-3.5 w-3.5" /> : <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />}
            {label}
    </span>
    );
}

function Notice({
                    tone,
                    title,
                    message,
                    icon: Icon,
                }: {
    tone: "info" | "warning" | "error";
    title: string;
    message: string;
    icon: React.ComponentType<{ className?: string }>;
}) {
    const styles =
        tone === "error"
            ? "border-red-500/25 bg-red-500/10 text-red-100"
            : tone === "warning"
                ? "border-amber-500/25 bg-amber-500/10 text-amber-100"
                : "border-sky-500/25 bg-sky-500/10 text-sky-100";

    return (
        <div className={cx("rounded-2xl border p-4 backdrop-blur", styles)}>
            <div className="flex items-start gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-white/[0.06]">
                    <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                    <div className="text-sm font-semibold">{title}</div>
                    <div className="mt-1 text-sm opacity-85">{message}</div>
                </div>
            </div>
        </div>
    );
}

function SkeletonLine({ w = "w-40" }: { w?: string }) {
    return <div className={cx("h-4 animate-pulse rounded bg-white/10", w)} />;
}
function SkeletonBlock({ className }: { className?: string }) {
    return <div className={cx("animate-pulse rounded-2xl bg-white/10", className)} />;
}

/* ---------------- Timeline ---------------- */

type TimelineStep = {
    key: string;
    label: string;
    description: string;
    done: boolean;
    current: boolean;
    icon: React.ComponentType<{ className?: string }>;
};

function buildTimeline(order?: Order | null, delivery?: Delivery | null): TimelineStep[] {
    const orderStatus = String(order?.status ?? "").toUpperCase();
    const deliveryStatus = String(delivery?.status ?? "").toUpperCase();
    const hasDelivery = Boolean(delivery);

    const base: Array<Omit<TimelineStep, "done" | "current"> & { doneIf: boolean; currentIf: boolean }> = [
        {
            key: "placed",
            label: "Order placed",
            description: "We received your order.",
            icon: Package,
            doneIf: Boolean(order) && orderStatus !== "",
            currentIf: !orderStatus,
        },
        {
            key: "approved",
            label: "Approved by RDC",
            description: "Order is confirmed and queued for packing.",
            icon: ShieldCheck,
            doneIf: ["APPROVED", "PACKED", "OUT_FOR_DELIVERY", "DELIVERED"].includes(orderStatus),
            currentIf: orderStatus === "PLACED",
        },
        {
            key: "packed",
            label: "Packed",
            description: "Items are packed and ready for dispatch.",
            icon: BadgeCheck,
            doneIf: ["PACKED", "OUT_FOR_DELIVERY", "DELIVERED"].includes(orderStatus),
            currentIf: orderStatus === "APPROVED",
        },
        {
            key: "assigned",
            label: "Driver assigned",
            description: hasDelivery ? "A delivery has been assigned." : "Waiting for a driver to be assigned.",
            icon: User,
            doneIf: hasDelivery,
            currentIf: orderStatus === "PACKED" && !hasDelivery,
        },
        {
            key: "out",
            label: "Out for delivery",
            description: "Driver is on the way to your location.",
            icon: Truck,
            doneIf:
                deliveryStatus === "OUT_FOR_DELIVERY" ||
                deliveryStatus === "DELIVERED" ||
                orderStatus === "OUT_FOR_DELIVERY" ||
                orderStatus === "DELIVERED",
            currentIf: hasDelivery && (deliveryStatus === "ASSIGNED" || orderStatus === "OUT_FOR_DELIVERY"),
        },
        {
            key: "delivered",
            label: "Delivered",
            description: "Order delivered successfully.",
            icon: CheckCircle2,
            doneIf: deliveryStatus === "DELIVERED" || orderStatus === "DELIVERED",
            currentIf: hasDelivery && deliveryStatus === "OUT_FOR_DELIVERY",
        },
    ];

    const steps = base.map((s) => ({
        key: s.key,
        label: s.label,
        description: s.description,
        icon: s.icon,
        done: s.doneIf,
        current: s.currentIf,
    }));

    const firstCurrentIdx = steps.findIndex((x) => x.current && !x.done);
    if (firstCurrentIdx >= 0) {
        steps.forEach((x, i) => (x.current = i === firstCurrentIdx));
    } else {
        const lastDoneIdx = [...steps].reverse().findIndex((x) => x.done);
        if (lastDoneIdx >= 0) {
            const idx = steps.length - 1 - lastDoneIdx;
            steps.forEach((x, i) => (x.current = i === idx && !x.done));
        }
    }

    return steps;
}

function Timeline({ steps }: { steps: TimelineStep[] }) {
    return (
        <div className="relative">
            <ol className="space-y-4">
                {steps.map((s, idx) => {
                    const isLast = idx === steps.length - 1;
                    const Icon = s.icon;

                    return (
                        <li key={s.key} className="relative pl-10">
                            {!isLast ? (
                                <span
                                    className={cx("absolute left-[15px] top-7 h-full w-px", s.done ? "bg-emerald-500/25" : "bg-white/10")}
                                    aria-hidden="true"
                                />
                            ) : null}

                            <span
                                className={cx(
                                    "absolute left-0 top-2 grid h-8 w-8 place-items-center rounded-2xl border",
                                    s.done
                                        ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-100"
                                        : s.current
                                            ? "border-cyan-500/25 bg-cyan-500/10 text-cyan-100"
                                            : "border-white/10 bg-white/[0.05] text-white/70"
                                )}
                                aria-hidden="true"
                            >
                <Icon className={cx("h-4 w-4", s.current && "motion-safe:animate-pulse")} />
              </span>

                            <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="min-w-0">
                                    <div className={cx("text-sm font-semibold", s.done ? "text-white/90" : s.current ? "text-white" : "text-white/75")}>
                                        {s.label}
                                    </div>
                                    <div className="mt-0.5 text-xs text-white/55">{s.description}</div>
                                </div>

                                {s.done ? <Pill icon={BadgeCheck} label="Done" tone="success" /> : s.current ? <Pill icon={Sparkles} label="In progress" tone="info" /> : <Pill label="Pending" tone="neutral" />}
                            </div>
                        </li>
                    );
                })}
            </ol>

            <style jsx>{`
                @media (prefers-reduced-motion: reduce) {
                    :global(.motion-safe\\:animate-pulse) {
                        animation: none !important;
                    }
                }
            `}</style>
        </div>
    );
}

/* ---------------- Page ---------------- */

export default function CustomerTrackingPage() {
    const params = useParams();
    const router = useRouter();

    // ✅ safe normalize for Next params
    const orderId = React.useMemo(() => normalizeParam((params as any)?.id), [params]);

    const [uid, setUid] = React.useState<string | null>(null);

    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState<string | null>(null);

    const [order, setOrder] = React.useState<Order | null>(null);
    const [delivery, setDelivery] = React.useState<Delivery | null>(null);
    const [rdc, setRdc] = React.useState<Rdc | null>(null);

    const [mapKey, setMapKey] = React.useState(0);
    const [refreshKey, setRefreshKey] = React.useState(0);

    // ✅ FIX: auth might be Auth | null in your project typing
    React.useEffect(() => {
        if (!auth) {
            setUid(null);
            return;
        }
        const unsub = onAuthStateChanged(auth, (u) => setUid(u?.uid ?? null));
        return () => unsub();
    }, []);

    React.useEffect(() => {
        if (!uid) return;

        // orderId missing
        if (!orderId) {
            setLoading(false);
            setError("Invalid tracking link (missing order id).");
            setOrder(null);
            setDelivery(null);
            setRdc(null);
            return;
        }

        let mounted = true;

        (async () => {
            setLoading(true);
            setError(null);

            try {
                const o = await getOrderById(orderId);

                if (!o) {
                    if (!mounted) return;
                    setError("Order not found.");
                    setOrder(null);
                    setDelivery(null);
                    setRdc(null);
                    return;
                }

                // UI-side ownership check
                if (String(o.customerId) !== String(uid)) {
                    router.replace("/customer/orders");
                    return;
                }

                // Load RDC doc safely
                let rdcDoc: Rdc | null = null;
                const rdcId = String((o as any)?.rdcId ?? "").trim();

                if (rdcId) {
                    const rdcSnap = await getDoc(doc(db, "rdcs", rdcId));
                    if (rdcSnap.exists()) {
                        const data = rdcSnap.data() as Omit<Rdc, "id"> & { id?: string };
                        const { id: _ignore, ...rest } = data;
                        rdcDoc = { ...(rest as any), id: rdcSnap.id } as Rdc;
                    }
                }

                // Load deliveries by order
                const dels = await getDeliveriesByOrder(orderId);
                const del = Array.isArray(dels) && dels.length ? dels[0] : null;

                if (!mounted) return;

                setOrder(o);
                setRdc(rdcDoc);
                setDelivery(del);
            } catch (e: unknown) {
                const msg = e instanceof Error ? e.message : "Failed to load tracking data.";
                if (mounted) setError(msg);
                if (mounted) {
                    setOrder(null);
                    setDelivery(null);
                    setRdc(null);
                }
            } finally {
                if (mounted) setLoading(false);
            }
        })();

        return () => {
            mounted = false;
        };
    }, [uid, orderId, router, refreshKey]);

    // ✅ ensure LatLng shape
    const customerLoc: LatLng | null =
        (order?.deliveryLocation && typeof (order as any).deliveryLocation?.lat === "number" && typeof (order as any).deliveryLocation?.lng === "number"
            ? (order as any).deliveryLocation
            : null) ?? null;

    const rdcLoc: LatLng | null =
        (rdc?.location && typeof (rdc as any).location?.lat === "number" && typeof (rdc as any).location?.lng === "number" ? (rdc as any).location : null) ?? null;

    const driverLoc: LatLng | null =
        (delivery?.currentLocation &&
        typeof (delivery as any).currentLocation?.lat === "number" &&
        typeof (delivery as any).currentLocation?.lng === "number"
            ? (delivery as any).currentLocation
            : null) ?? null;

    const markers: MapMarker[] = React.useMemo(() => {
        const list: MapMarker[] = [];

        if (rdcLoc) {
            list.push({
                id: "rdc",
                position: rdcLoc,
                title: rdc?.name ? `RDC: ${rdc.name}` : "RDC",
                description: rdc?.province ? `Province: ${rdc.province}` : undefined,
            });
        }

        if (customerLoc) {
            list.push({
                id: "customer",
                position: customerLoc,
                title: "Customer",
                description: order?.deliveryAddress ?? "Customer delivery point",
            });
        }

        if (driverLoc) {
            list.push({
                id: "driver",
                position: driverLoc,
                title: "Driver (Live)",
                description: delivery?.status ? `Status: ${formatStatusLabel(delivery.status)}` : "Live location",
            });
        }

        return list;
    }, [rdcLoc, customerLoc, driverLoc, rdc?.name, rdc?.province, order?.deliveryAddress, delivery?.status]);

    const center: LatLng = React.useMemo(() => {
        if (driverLoc) return driverLoc;
        if (rdcLoc && customerLoc) return midpoint(rdcLoc, customerLoc);
        if (customerLoc) return customerLoc;
        if (rdcLoc) return rdcLoc;
        return { lat: 7.8731, lng: 80.7718 };
    }, [rdcLoc, customerLoc, driverLoc]);

    const path: LatLng[] | undefined = React.useMemo(() => {
        if (rdcLoc && customerLoc) {
            if (driverLoc) return [rdcLoc, driverLoc, customerLoc];
            return [rdcLoc, customerLoc];
        }
        return undefined;
    }, [rdcLoc, customerLoc, driverLoc]);

    const timeline = React.useMemo(() => buildTimeline(order, delivery), [order, delivery]);

    const orderStatusTone: PillTone =
        order?.status === "DELIVERED" ? "success" : order?.status === "CANCELLED" ? "warning" : "info";

    const deliveryStatusTone: PillTone =
        delivery?.status === "DELIVERED" ? "success" : delivery?.status ? "info" : "neutral";

    const distDriverToCustomer = formatKm(kmFromLatLng(driverLoc, customerLoc));
    const distRdcToCustomer = formatKm(kmFromLatLng(rdcLoc, customerLoc));

    const canRecenter = Boolean(customerLoc || driverLoc || rdcLoc);

    return (
        <ProtectedRoute allowRoles={["customer"]}>
            <div className="relative">
                {/* Premium background */}
                <div className="pointer-events-none absolute inset-0 -z-10">
                    <div className="absolute inset-0 bg-gradient-to-b from-[#050B18] via-[#050B18] to-black" />
                    <div className="absolute -top-28 left-1/2 h-[30rem] w-[30rem] -translate-x-1/2 rounded-full bg-cyan-500/10 blur-3xl" />
                    <div className="absolute -bottom-32 right-10 h-[26rem] w-[26rem] rounded-full bg-indigo-500/10 blur-3xl" />
                </div>

                <motion.div initial="hidden" animate="show" variants={stagger} className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
                    {/* Header */}
                    <motion.div variants={fadeUp} className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs text-white/70">
                  <Sparkles className="h-3.5 w-3.5" />
                  Customer • Tracking
                </span>

                                {order?.status ? <Pill icon={Package} label={formatStatusLabel(order.status)} tone={orderStatusTone} /> : null}
                                {delivery?.status ? <Pill icon={Truck} label={formatStatusLabel(delivery.status)} tone={deliveryStatusTone} /> : null}
                            </div>

                            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Delivery Tracking</h1>
                            <p className="mt-1 text-sm text-white/60">Track your delivery with live driver updates when available.</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <Link
                                href={orderId ? `/customer/orders/${orderId}` : "/customer/orders"}
                                className={cx(
                                    "inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold",
                                    "border-white/10 bg-white/[0.06] text-white/90 hover:bg-white/[0.10]",
                                    "transition motion-reduce:transition-none"
                                )}
                            >
                                <ArrowLeft className="h-4 w-4" />
                                Back to order
                            </Link>

                            <button
                                type="button"
                                onClick={() => {
                                    setRefreshKey((k) => k + 1);
                                    setMapKey((k) => k + 1);
                                }}
                                className={cx(
                                    "inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold",
                                    "border-white/10 bg-white/[0.04] text-white/85 hover:bg-white/[0.08]",
                                    "transition motion-reduce:transition-none"
                                )}
                            >
                                <RefreshCw className="h-4 w-4" />
                                Refresh
                            </button>
                        </div>
                    </motion.div>

                    {/* Error */}
                    <AnimatePresence>
                        {error ? (
                            <motion.div variants={fadeUp} className="mt-5">
                                <Notice tone="error" icon={XCircle} title="Something went wrong" message={error} />
                            </motion.div>
                        ) : null}
                    </AnimatePresence>

                    {/* Loading */}
                    {loading ? (
                        <motion.div variants={fadeUp} className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
                            <div className="lg:col-span-8">
                                <GlassCard title="Map" subtitle="Loading live tracking map" className="overflow-hidden">
                                    <SkeletonBlock className="h-[520px] w-full" />
                                </GlassCard>
                            </div>

                            <div className="lg:col-span-4 space-y-6">
                                <GlassCard title="Order summary" subtitle="Fetching details">
                                    <div className="space-y-4">
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <div className="text-xs text-white/55">Order ID</div>
                                                <div className="mt-2">
                                                    <SkeletonLine w="w-32" />
                                                </div>
                                            </div>
                                            <div>
                                                <div className="text-xs text-white/55">Order status</div>
                                                <div className="mt-2">
                                                    <SkeletonLine w="w-28" />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <div className="text-xs text-white/55">Delivery</div>
                                                <div className="mt-2">
                                                    <SkeletonLine w="w-36" />
                                                </div>
                                            </div>
                                            <div>
                                                <div className="text-xs text-white/55">Driver</div>
                                                <div className="mt-2">
                                                    <SkeletonLine w="w-24" />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="relative mt-2 h-1 w-full overflow-hidden rounded-full bg-white/10">
                                            <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.6s_infinite] bg-gradient-to-r from-transparent via-white/12 to-transparent" />
                                        </div>
                                    </div>

                                    <style>{`
                    @keyframes shimmer {
                      0% { transform: translateX(-100%); }
                      100% { transform: translateX(100%); }
                    }
                  `}</style>
                                </GlassCard>

                                <GlassCard title="Status timeline" subtitle="Loading updates">
                                    <div className="space-y-3">
                                        <SkeletonLine w="w-48" />
                                        <SkeletonLine w="w-56" />
                                        <SkeletonLine w="w-44" />
                                        <SkeletonLine w="w-52" />
                                        <SkeletonLine w="w-40" />
                                    </div>
                                </GlassCard>
                            </div>
                        </motion.div>
                    ) : (
                        <motion.div variants={fadeUp} className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
                            {/* Map */}
                            <div className="lg:col-span-8">
                                <GlassCard
                                    title="Live map"
                                    subtitle="RDC, customer, and driver markers (when available)"
                                    right={
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Pill icon={Warehouse} label="RDC" tone="neutral" />
                                            <Pill icon={MapPin} label="Customer" tone="info" />
                                            <Pill icon={Truck} label="Driver" tone="success" />
                                        </div>
                                    }
                                    className="overflow-hidden"
                                >
                                    <div className="overflow-hidden rounded-2xl border border-white/10 bg-black/20">
                                        <MapView
                                            key={mapKey}
                                            center={center}
                                            markers={markers}
                                            path={path}
                                            className="h-[520px] w-full overflow-hidden rounded-2xl"
                                        />
                                    </div>

                                    {/* Map actions + stats */}
                                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                                        <div className="flex flex-wrap items-center gap-2 text-xs text-white/60">
                      <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5">
                        <Navigation className="h-3.5 w-3.5" />
                        RDC → Customer: <span className="font-semibold text-white/80">{distRdcToCustomer}</span>
                      </span>

                                            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5">
                        <Truck className="h-3.5 w-3.5" />
                        Driver → Customer: <span className="font-semibold text-white/80">{distDriverToCustomer}</span>
                      </span>
                                        </div>

                                        <button
                                            type="button"
                                            disabled={!canRecenter}
                                            onClick={() => setMapKey((k) => k + 1)}
                                            className={cx(
                                                "inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-sm font-semibold",
                                                "border-white/10 bg-white/[0.06] text-white/90 hover:bg-white/[0.10]",
                                                "transition motion-reduce:transition-none",
                                                !canRecenter && "cursor-not-allowed opacity-60"
                                            )}
                                        >
                                            <Crosshair className="h-4 w-4" />
                                            Recenter
                                        </button>
                                    </div>

                                    {/* Data quality notices */}
                                    <div className="mt-4 space-y-3">
                                        {!customerLoc ? (
                                            <Notice
                                                tone="warning"
                                                icon={Info}
                                                title="Customer location missing"
                                                message="This order has no deliveryLocation (lat/lng), so the customer marker can’t be displayed."
                                            />
                                        ) : null}

                                        {!rdcLoc ? (
                                            <Notice
                                                tone="warning"
                                                icon={Info}
                                                title="RDC location missing"
                                                message={`We couldn’t find an RDC location for rdcs/${String(order?.rdcId ?? "—")}. Add a location (lat/lng) field to show the RDC marker.`}
                                            />
                                        ) : null}

                                        {order?.status === "CANCELLED" ? (
                                            <Notice
                                                tone="error"
                                                icon={XCircle}
                                                title="Order cancelled"
                                                message="Tracking may be unavailable because this order is cancelled."
                                            />
                                        ) : null}
                                    </div>
                                </GlassCard>
                            </div>

                            {/* Side panel */}
                            <div className="lg:col-span-4 space-y-6">
                                <GlassCard title="Order summary" subtitle="Key details for this delivery">
                                    <div className="space-y-4">
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="min-w-0">
                                                <div className="text-xs text-white/55">Order ID</div>
                                                <div className="mt-2 inline-flex max-w-full items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-2 text-sm font-semibold text-white/90">
                                                    <Package className="h-4 w-4 text-white/70" />
                                                    <span className="truncate">{order?.id ?? orderId}</span>
                                                </div>
                                            </div>

                                            <div className="min-w-0">
                                                <div className="text-xs text-white/55">Order status</div>
                                                <div className="mt-2">
                                                    <Pill icon={ShieldCheck} label={formatStatusLabel(order?.status)} tone={orderStatusTone} />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="min-w-0">
                                                <div className="text-xs text-white/55">Delivery status</div>
                                                <div className="mt-2">
                                                    <Pill
                                                        icon={Truck}
                                                        label={delivery?.status ? formatStatusLabel(delivery.status) : "Not assigned yet"}
                                                        tone={delivery?.status ? deliveryStatusTone : "neutral"}
                                                    />
                                                </div>
                                            </div>

                                            <div className="min-w-0">
                                                <div className="text-xs text-white/55">RDC</div>
                                                <div className="mt-2">
                                                    <div className="inline-flex max-w-full items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-2 text-sm font-semibold text-white/90">
                                                        <Warehouse className="h-4 w-4 text-white/70" />
                                                        <span className="truncate">{rdc?.name ?? "—"}</span>
                                                    </div>
                                                    {rdc?.province ? <div className="mt-1 truncate text-xs text-white/55">{rdc.province}</div> : null}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="rounded-3xl border border-white/10 bg-black/20 p-4">
                                            <div className="flex items-center gap-2 text-xs font-semibold text-white/70">
                                                <MapPin className="h-4 w-4 text-white/60" />
                                                Delivery address
                                            </div>
                                            <div className="mt-2 text-sm text-white/75">{order?.deliveryAddress ?? "—"}</div>
                                            <div className="mt-2 text-xs text-white/45">Markers appear when lat/lng data is available.</div>
                                        </div>

                                        {!delivery ? (
                                            <Notice
                                                tone="info"
                                                icon={Loader2}
                                                title="Waiting for assignment"
                                                message="A driver hasn’t been assigned yet. Once assigned, you’ll see the live driver marker."
                                            />
                                        ) : null}
                                    </div>

                                    <div className="mt-5 flex flex-wrap gap-2">
                                        <Link
                                            href={orderId ? `/customer/orders/${orderId}` : "/customer/orders"}
                                            className={cx(
                                                "inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-sm font-semibold",
                                                "border-white/10 bg-white/[0.06] text-white/90 hover:bg-white/[0.10]",
                                                "transition motion-reduce:transition-none"
                                            )}
                                        >
                                            <Eye className="h-4 w-4" />
                                            View order
                                            <ChevronRight className="h-4 w-4" />
                                        </Link>
                                    </div>
                                </GlassCard>

                                <GlassCard title="Status timeline" subtitle="Progress of your order and delivery">
                                    <Timeline steps={timeline} />
                                </GlassCard>

                                <GlassCard title="Tips" subtitle="If your map looks empty">
                                    <ul className="list-disc space-y-2 pl-5 text-sm text-white/75">
                                        <li>
                                            Ensure the order has <span className="font-mono text-white/85">deliveryLocation</span> (lat/lng).
                                        </li>
                                        <li>
                                            Ensure the RDC document has <span className="font-mono text-white/85">location</span> (lat/lng).
                                        </li>
                                        <li>
                                            Driver marker appears when the delivery has <span className="font-mono text-white/85">currentLocation</span>.
                                        </li>
                                        <li>After changing Firestore rules, do a hard refresh.</li>
                                    </ul>
                                </GlassCard>
                            </div>
                        </motion.div>
                    )}
                </motion.div>
            </div>
        </ProtectedRoute>
    );
}