// src/app/ho/page.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { collection, getDocs } from "firebase/firestore";

import { AnimatePresence, motion } from "framer-motion";
import {
    Activity,
    BarChart3,
    Boxes,
    CalendarClock,
    ChevronRight,
    CircleDollarSign,
    ClipboardList,
    Layers3,
    Loader2,
    RefreshCw,
    ShieldCheck,
    Sparkles,
    TrendingUp,
    Truck,
    Users,
    AlertTriangle,
} from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";
import { db } from "@/lib/firebase";
import type { Order, OrderStatus, Delivery } from "@/types";

function money(n: number) {
    return `LKR ${Number(n || 0).toFixed(2)}`;
}

const ALL_STATUSES: OrderStatus[] = [
    "PLACED",
    "APPROVED",
    "PACKED",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "CANCELLED",
];

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function normalizeStatus(v: unknown) {
    return String(v ?? "")
        .trim()
        .toUpperCase()
        .replace(/\s+/g, "_");
}

/* --------------------- premium ui atoms (single file) --------------------- */

function GlassCard({
                       children,
                       className,
                       tone = "default",
                   }: {
    children: React.ReactNode;
    className?: string;
    tone?: "default" | "strong";
}) {
    return (
        <div
            className={cx(
                "relative overflow-hidden rounded-3xl border backdrop-blur-2xl",
                "shadow-[0_30px_120px_-80px_rgba(0,0,0,0.95)] ring-1",
                tone === "strong"
                    ? "border-white/14 bg-black/55 ring-white/10"
                    : "border-white/10 bg-white/[0.06] ring-white/5",
                className
            )}
        >
            <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-cyan-500/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-indigo-500/10 blur-3xl" />
            {children}
        </div>
    );
}

function Badge({
                   children,
                   tone = "neutral",
                   icon: Icon,
               }: {
    children: React.ReactNode;
    tone?: "neutral" | "info" | "ok" | "warn" | "bad";
    icon?: React.ComponentType<{ className?: string }>;
}) {
    const cls =
        tone === "ok"
            ? "border-emerald-300/20 bg-emerald-500/10 text-emerald-100"
            : tone === "warn"
                ? "border-amber-300/20 bg-amber-500/10 text-amber-100"
                : tone === "bad"
                    ? "border-rose-300/20 bg-rose-500/10 text-rose-100"
                    : tone === "info"
                        ? "border-cyan-300/20 bg-cyan-500/10 text-cyan-100"
                        : "border-white/10 bg-white/5 text-slate-100";

    return (
        <span
            className={cx(
                "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold",
                cls
            )}
        >
      {Icon ? <Icon className="h-3.5 w-3.5 opacity-90" /> : null}
            {children}
    </span>
    );
}

function PrimaryButton({
                           children,
                           onClick,
                           disabled,
                           className,
                           icon: Icon,
                       }: {
    children: React.ReactNode;
    onClick?: () => void;
    disabled?: boolean;
    className?: string;
    icon?: React.ComponentType<{ className?: string }>;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            className={cx(
                "group inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold",
                "bg-cyan-500/90 text-slate-950 shadow-[0_16px_40px_-18px_rgba(34,211,238,0.85)]",
                "hover:bg-cyan-400 transition motion-reduce:transition-none",
                "disabled:cursor-not-allowed disabled:opacity-60",
                className
            )}
        >
            {Icon ? (
                <Icon className="h-4 w-4 opacity-90 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transition-none" />
            ) : null}
            {children}
        </button>
    );
}

function OutlineButton({
                           children,
                           onClick,
                           disabled,
                           className,
                           icon: Icon,
                       }: {
    children: React.ReactNode;
    onClick?: () => void;
    disabled?: boolean;
    className?: string;
    icon?: React.ComponentType<{ className?: string }>;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            className={cx(
                "group inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold",
                "border-white/12 bg-white/[0.06] text-white/90 hover:bg-white/[0.10]",
                "transition motion-reduce:transition-none",
                "disabled:cursor-not-allowed disabled:opacity-60",
                className
            )}
        >
            {Icon ? (
                <Icon className="h-4 w-4 opacity-90 transition-transform group-hover:-translate-y-0.5 motion-reduce:transition-none" />
            ) : null}
            {children}
        </button>
    );
}

function StatCard({
                      title,
                      value,
                      subtitle,
                      icon: Icon,
                      tone = "neutral",
                      hint,
                  }: {
    title: string;
    value: React.ReactNode;
    subtitle?: string;
    icon: React.ComponentType<{ className?: string }>;
    tone?: "neutral" | "good" | "warn";
    hint?: string;
}) {
    const glow =
        tone === "good"
            ? "from-emerald-500/18 via-transparent to-transparent"
            : tone === "warn"
                ? "from-amber-500/18 via-transparent to-transparent"
                : "from-cyan-500/18 via-transparent to-transparent";

    const pillTone: "ok" | "warn" | "info" =
        tone === "good" ? "ok" : tone === "warn" ? "warn" : "info";

    return (
        <motion.div
            initial={{ opacity: 0, y: 12, filter: "blur(8px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.35 }}
        >
            <GlassCard className="p-5" tone="default">
                <div className={cx("pointer-events-none absolute inset-0 bg-gradient-to-br", glow)} />
                <div className="relative flex items-start justify-between gap-4">
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
                            <Badge tone={pillTone} icon={Icon}>
                                {title}
                            </Badge>
                        </div>
                        <div className="mt-3 text-3xl font-semibold tracking-tight text-white">
                            {value}
                        </div>
                        {subtitle ? (
                            <div className="mt-1 text-sm text-white/65">{subtitle}</div>
                        ) : null}
                    </div>

                    <div className="relative grid h-12 w-12 place-items-center rounded-2xl border border-white/12 bg-white/[0.06] text-white/90">
                        <Icon className="h-5 w-5" />
                    </div>
                </div>

                {hint ? <div className="relative mt-4 text-xs text-white/55">{hint}</div> : null}
            </GlassCard>
        </motion.div>
    );
}

function QuickLinkCard({
                           href,
                           title,
                           desc,
                           badge,
                           icon: Icon,
                       }: {
    href: string;
    title: string;
    desc: string;
    badge: string;
    icon: React.ComponentType<{ className?: string }>;
}) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 14, filter: "blur(10px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.35 }}
        >
            <Link href={href} className="group block">
                <GlassCard
                    className={cx(
                        "p-5 transition motion-reduce:transition-none",
                        "hover:border-white/20 hover:bg-white/[0.07]"
                    )}
                    tone="default"
                >
                    <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <Badge>{badge}</Badge>
                                <h3 className="text-base font-semibold text-white">{title}</h3>
                            </div>
                            <p className="mt-2 text-sm text-white/70">{desc}</p>
                        </div>

                        <div className="grid h-12 w-12 place-items-center rounded-2xl border border-white/12 bg-white/[0.06] text-white/90">
                            <Icon className="h-5 w-5" />
                        </div>
                    </div>

                    <div className="mt-5 flex items-center justify-between">
                        <span className="text-xs font-semibold text-white/70">Open module</span>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-200">
              Continue
              <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1 motion-reduce:transition-none" />
            </span>
                    </div>
                </GlassCard>
            </Link>
        </motion.div>
    );
}

function SkeletonBlock() {
    return (
        <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                    <GlassCard key={i} className="p-5">
                        <div className="h-4 w-1/3 animate-pulse rounded bg-white/10 motion-reduce:animate-none" />
                        <div className="mt-3 h-8 w-2/3 animate-pulse rounded bg-white/10 motion-reduce:animate-none" />
                        <div className="mt-3 h-3 w-1/2 animate-pulse rounded bg-white/10 motion-reduce:animate-none" />
                    </GlassCard>
                ))}
            </div>

            <GlassCard className="p-5 sm:p-6">
                <div className="h-5 w-40 animate-pulse rounded bg-white/10 motion-reduce:animate-none" />
                <div className="mt-2 h-4 w-72 animate-pulse rounded bg-white/10 motion-reduce:animate-none" />
                <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {Array.from({ length: 6 }).map((_, i) => (
                        <div key={i} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                            <div className="h-4 w-24 animate-pulse rounded bg-white/10 motion-reduce:animate-none" />
                            <div className="mt-3 h-8 w-16 animate-pulse rounded bg-white/10 motion-reduce:animate-none" />
                            <div className="mt-3 h-2 w-full animate-pulse rounded bg-white/10 motion-reduce:animate-none" />
                        </div>
                    ))}
                </div>
            </GlassCard>
        </div>
    );
}

/* -------------------------------- page -------------------------------- */

export default function HoDashboardPage() {
    const [loading, setLoading] = React.useState(true);
    const [refreshing, setRefreshing] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);

    const [orders, setOrders] = React.useState<Order[]>([]);
    const [deliveries, setDeliveries] = React.useState<Delivery[]>([]);

    // ✅ FIX: SAFE doc -> typed object mapping (prevents duplicate `id`)
    const mapDoc = React.useCallback(<T extends { id: string }>(d: any): T => {
        const data = d.data() as Omit<T, "id"> & { id?: string };
        const { id: _ignore, ...rest } = data;
        return { ...(rest as any), id: d.id } as T;
    }, []);

    const fetchAll = React.useCallback(async () => {
        setError(null);

        const [orderSnaps, deliverySnaps] = await Promise.all([
            getDocs(collection(db, "orders")),
            getDocs(collection(db, "deliveries")),
        ]);

        const orderList: Order[] = orderSnaps.docs.map((d) => mapDoc<Order>(d));
        const deliveryList: Delivery[] = deliverySnaps.docs.map((d) => mapDoc<Delivery>(d));

        setOrders(orderList);
        setDeliveries(deliveryList);
    }, [mapDoc]);

    React.useEffect(() => {
        let mounted = true;

        (async () => {
            setLoading(true);
            setError(null);

            try {
                const [orderSnaps, deliverySnaps] = await Promise.all([
                    getDocs(collection(db, "orders")),
                    getDocs(collection(db, "deliveries")),
                ]);

                const orderList: Order[] = orderSnaps.docs.map((d) => mapDoc<Order>(d));
                const deliveryList: Delivery[] = deliverySnaps.docs.map((d) => mapDoc<Delivery>(d));

                if (!mounted) return;
                setOrders(orderList);
                setDeliveries(deliveryList);
            } catch (e: unknown) {
                const msg = e instanceof Error ? e.message : "Failed to load dashboard data.";
                if (mounted) setError(msg);
            } finally {
                if (mounted) setLoading(false);
            }
        })();

        return () => {
            mounted = false;
        };
    }, [mapDoc]);

    const onRefresh = async () => {
        setRefreshing(true);
        try {
            await fetchAll();
        } catch (e: unknown) {
            const msg = e instanceof Error ? e.message : "Failed to refresh data.";
            setError(msg);
        } finally {
            setRefreshing(false);
        }
    };

    // ✅ Delivered Orders computed from BOTH sources safely.
    const deliveredOrderIds = React.useMemo(() => {
        const set = new Set<string>();

        for (const o of orders) {
            if (normalizeStatus((o as any).status) === "DELIVERED") set.add(o.id);
        }

        for (const d of deliveries) {
            if (normalizeStatus((d as any).status) === "DELIVERED") {
                const oid = String((d as any).orderId ?? "").trim();
                if (oid) set.add(oid);
            }
        }

        return set;
    }, [orders, deliveries]);

    const totalOrders = orders.length;

    const totalSales = React.useMemo(
        () => orders.reduce((sum, o) => sum + Number((o as any).total || 0), 0),
        [orders]
    );

    const deliveredCount = deliveredOrderIds.size;

    const activePipeline = React.useMemo(() => {
        const inProgressOrderIds = new Set<string>();
        for (const o of orders) {
            const s = normalizeStatus((o as any).status);
            if (s === "PLACED" || s === "APPROVED" || s === "PACKED" || s === "OUT_FOR_DELIVERY") {
                inProgressOrderIds.add(o.id);
            }
        }

        const inProgressDeliveryOrderIds = new Set<string>();
        for (const d of deliveries) {
            const ds = normalizeStatus((d as any).status);
            if (ds && ds !== "DELIVERED" && ds !== "CANCELLED") {
                const oid = String((d as any).orderId ?? "").trim();
                if (oid) inProgressDeliveryOrderIds.add(oid);
            }
        }

        const union = new Set<string>([...inProgressOrderIds, ...inProgressDeliveryOrderIds]);
        for (const id of deliveredOrderIds) union.delete(id);
        return union.size;
    }, [orders, deliveries, deliveredOrderIds]);

    const statusCounts = React.useMemo(() => {
        const map: Record<string, number> = {};
        for (const s of ALL_STATUSES) map[s] = 0;

        for (const o of orders) {
            const s = (normalizeStatus((o as any).status) || "PLACED") as string;
            map[s] = (map[s] ?? 0) + 1;
        }

        // If orders don't get updated to delivered, fill from deliveries-derived set
        if ((map["DELIVERED"] ?? 0) === 0) {
            let extraDelivered = 0;
            for (const id of deliveredOrderIds) {
                const o = orders.find((x) => x.id === id);
                if (!o || normalizeStatus((o as any).status) !== "DELIVERED") extraDelivered++;
            }
            map["DELIVERED"] = (map["DELIVERED"] ?? 0) + extraDelivered;
        }

        return map as Record<OrderStatus, number>;
    }, [orders, deliveredOrderIds]);

    const statusMeta: Array<{
        key: OrderStatus;
        label: string;
        tone: "neutral" | "ok" | "warn" | "bad";
        icon: React.ComponentType<{ className?: string }>;
    }> = [
        { key: "PLACED", label: "Placed", tone: "neutral", icon: ClipboardList },
        { key: "APPROVED", label: "Approved", tone: "neutral", icon: ShieldCheck },
        { key: "PACKED", label: "Packed", tone: "neutral", icon: Boxes },
        { key: "OUT_FOR_DELIVERY", label: "Out for delivery", tone: "warn", icon: Truck },
        { key: "DELIVERED", label: "Delivered", tone: "ok", icon: TrendingUp },
        { key: "CANCELLED", label: "Cancelled", tone: "bad", icon: AlertTriangle },
    ];

    const badgeClass = (tone: "neutral" | "ok" | "warn" | "bad") =>
        cx(
            "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold",
            "border-white/10 bg-white/5 text-slate-100",
            tone === "ok" && "border-emerald-300/20 bg-emerald-500/10 text-emerald-100",
            tone === "warn" && "border-amber-300/20 bg-amber-500/10 text-amber-100",
            tone === "bad" && "border-rose-300/20 bg-rose-500/10 text-rose-100"
        );

    const quickLinks = [
        {
            href: "/ho/analytics",
            title: "Analytics",
            desc: "Trends, KPIs and performance insights.",
            badge: "Reports",
            icon: BarChart3,
        },
        {
            href: "/ho/users",
            title: "Users",
            desc: "Manage staff roles and customer access.",
            badge: "Access",
            icon: Users,
        },
        {
            href: "/ho/products",
            title: "Products",
            desc: "Catalog, pricing and availability controls.",
            badge: "Catalog",
            icon: Layers3,
        },
    ];

    return (
        <ProtectedRoute allowRoles={["ho"]}>
            <div className="relative space-y-6">
                {/* Ambient background */}
                <div className="pointer-events-none absolute inset-x-0 -top-10 -z-10 mx-auto h-80 max-w-6xl">
                    <div className="absolute left-1/2 top-0 h-72 w-72 -translate-x-1/2 rounded-full bg-cyan-500/10 blur-3xl" />
                    <div className="absolute right-8 top-12 h-72 w-72 rounded-full bg-indigo-500/10 blur-3xl" />
                </div>

                {/* Header */}
                <motion.section
                    initial={{ opacity: 0, y: 10, filter: "blur(10px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    transition={{ duration: 0.35 }}
                    className="space-y-4"
                >
                    <div className="flex flex-wrap items-end justify-between gap-3">
                        <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <Badge icon={ShieldCheck}>Head Office</Badge>
                                <Badge tone="info" icon={Sparkles}>
                                    Enterprise dashboard
                                </Badge>
                                <Badge tone="neutral" icon={Activity}>
                                    Realtime-ready
                                </Badge>
                            </div>

                            <h1 className="text-2xl font-semibold text-white sm:text-3xl">
                                Head Office Dashboard
                            </h1>
                            <p className="text-sm text-white/70">
                                National sales & distribution overview for ISDN.
                            </p>
                        </div>

                        <div className="flex items-center gap-2">
                            <Badge icon={ClipboardList}>Orders: {loading ? "…" : totalOrders}</Badge>

                            <OutlineButton
                                onClick={onRefresh}
                                disabled={loading || refreshing}
                                icon={refreshing ? Loader2 : RefreshCw}
                            >
                                {refreshing ? "Refreshing…" : "Refresh"}
                            </OutlineButton>
                        </div>
                    </div>

                    {/* Quick links */}
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {quickLinks.map((l) => (
                            <QuickLinkCard
                                key={l.href}
                                href={l.href}
                                title={l.title}
                                desc={l.desc}
                                badge={l.badge}
                                icon={l.icon}
                            />
                        ))}
                    </div>
                </motion.section>

                {/* Error */}
                <AnimatePresence>
                    {error ? (
                        <motion.div
                            initial={{ opacity: 0, y: -6, filter: "blur(8px)" }}
                            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                            exit={{ opacity: 0, y: -6, filter: "blur(8px)" }}
                            transition={{ duration: 0.25 }}
                        >
                            <GlassCard className="p-4" tone="strong">
                                <div className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-10 w-10 place-items-center rounded-2xl border border-rose-300/20 bg-rose-500/10 text-rose-100">
                    <AlertTriangle className="h-5 w-5" />
                  </span>
                                    <div className="min-w-0">
                                        <div className="text-sm font-semibold text-white">Something went wrong</div>
                                        <div className="mt-1 text-sm text-white/70">{error}</div>
                                    </div>
                                </div>
                            </GlassCard>
                        </motion.div>
                    ) : null}
                </AnimatePresence>

                {/* Loading */}
                {loading ? (
                    <SkeletonBlock />
                ) : orders.length === 0 ? (
                    /* Empty state */
                    <GlassCard className="p-6 sm:p-8" tone="strong">
                        <div className="flex flex-col items-start gap-2">
                            <Badge icon={CalendarClock}>No data</Badge>
                            <h2 className="text-lg font-semibold text-white">No orders found</h2>
                            <p className="text-sm text-white/70">
                                There are currently no documents in the{" "}
                                <span className="font-semibold text-white">orders</span> collection.
                                Once orders are created, this dashboard will populate automatically.
                            </p>

                            <div className="mt-4 flex flex-wrap items-center gap-2">
                                <PrimaryButton onClick={onRefresh} icon={RefreshCw}>
                                    Reload
                                </PrimaryButton>
                                <Link href="/ho/products">
                                    <OutlineButton icon={Layers3}>Manage products</OutlineButton>
                                </Link>
                                <Link href="/ho/users">
                                    <OutlineButton icon={Users}>Manage users</OutlineButton>
                                </Link>
                            </div>
                        </div>
                    </GlassCard>
                ) : (
                    <>
                        {/* KPI Cards */}
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            <StatCard
                                title="Total Orders"
                                value={totalOrders}
                                subtitle="All time orders"
                                icon={ClipboardList}
                                tone="neutral"
                                hint="All orders found in Firestore orders collection."
                            />
                            <StatCard
                                title="Total Sales"
                                value={money(totalSales)}
                                subtitle="Sum of order totals"
                                icon={CircleDollarSign}
                                tone="good"
                                hint="Gross sum based on orders.total."
                            />
                            <StatCard
                                title="Delivered Orders"
                                value={deliveredCount}
                                subtitle="Derived from deliveries"
                                icon={Truck}
                                tone="good"
                                hint="Accurate even when orders.status stops at PACKED."
                            />
                            <StatCard
                                title="Active Pipeline"
                                value={activePipeline}
                                subtitle="Orders in progress"
                                icon={Activity}
                                tone="warn"
                                hint="Union of in-progress order + delivery documents."
                            />
                        </div>

                        {/* Status Breakdown */}
                        <GlassCard className="p-5 sm:p-6" tone="default">
                            <div className="flex flex-wrap items-end justify-between gap-3">
                                <div>
                                    <div className="flex items-center gap-2">
                    <span className="grid h-10 w-10 place-items-center rounded-2xl border border-white/12 bg-white/[0.06] text-white/90">
                      <BarChart3 className="h-5 w-5" />
                    </span>
                                        <div>
                                            <h2 className="text-lg font-semibold text-white">Orders by Status</h2>
                                            <p className="mt-1 text-sm text-white/70">
                                                Distribution lifecycle overview.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Badge icon={ShieldCheck}>Realtime-ready</Badge>
                                    <Badge icon={Layers3}>
                                        Orders: {orders.length} • Deliveries: {deliveries.length}
                                    </Badge>
                                </div>
                            </div>

                            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                {statusMeta.map((s, idx) => {
                                    const count = statusCounts[s.key] ?? 0;
                                    const pct = Math.min(100, totalOrders > 0 ? (count / totalOrders) * 100 : 0);

                                    const barCls =
                                        s.tone === "ok"
                                            ? "from-emerald-400/60 to-emerald-400/15"
                                            : s.tone === "warn"
                                                ? "from-amber-400/60 to-amber-400/15"
                                                : s.tone === "bad"
                                                    ? "from-rose-400/60 to-rose-400/15"
                                                    : "from-cyan-400/60 to-cyan-400/15";

                                    return (
                                        <motion.div
                                            key={s.key}
                                            initial={{ opacity: 0, y: 12, filter: "blur(10px)" }}
                                            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                                            transition={{ duration: 0.35, delay: Math.min(0.18, idx * 0.03) }}
                                            className="rounded-2xl border border-white/10 bg-white/5 p-4"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                        <span className={badgeClass(s.tone)}>
                          <s.icon className="h-3.5 w-3.5 opacity-90" />
                            {s.label}
                        </span>
                                                <span className="text-xs text-white/55">{s.key}</span>
                                            </div>

                                            <div className="mt-3 flex items-end justify-between gap-3">
                                                <div className="text-3xl font-semibold text-white">{count}</div>
                                                <div className="text-xs font-semibold text-white/60">{pct.toFixed(0)}%</div>
                                            </div>

                                            <div className="mt-3 h-2 w-full rounded-full bg-white/10">
                                                <div
                                                    className={cx("h-2 rounded-full bg-gradient-to-r motion-reduce:transition-none", barCls)}
                                                    style={{ width: `${pct}%`, transition: "width 260ms ease" }}
                                                />
                                            </div>

                                            <div className="mt-3 flex items-center justify-between text-[11px] text-white/55">
                                                <span>Share of total</span>
                                                <span className="inline-flex items-center gap-1">
                          <TrendingUp className="h-3.5 w-3.5" />
                                                    {count} records
                        </span>
                                            </div>
                                        </motion.div>
                                    );
                                })}
                            </div>

                            <div className="mt-5 text-xs text-white/60">
                                Note: Status counts come from{" "}
                                <span className="font-semibold text-white">orders.status</span>. If your system doesn’t update
                                orders to DELIVERED, the Delivered KPI is derived from{" "}
                                <span className="font-semibold text-white">deliveries.status</span>.
                            </div>
                        </GlassCard>
                    </>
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