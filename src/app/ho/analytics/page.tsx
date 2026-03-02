// src/app/ho/analytics/page.tsx
"use client";

import * as React from "react";
import { collection, getDocs } from "firebase/firestore";

import { AnimatePresence, motion } from "framer-motion";
import {
    Activity,
    AlertTriangle,
    BarChart3,
    CalendarClock,
    CheckCircle2,
    ClipboardList,
    Loader2,
    RefreshCw,
    ShieldCheck,
    Sparkles,
    Truck,
    TrendingUp,
    PackageCheck,
    Radar,
    Info,
} from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";
import { db } from "@/lib/firebase";
import type { Order, Delivery } from "@/types";

function startOfToday() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
}

function toDate(v: unknown): Date | null {
    if (!v) return null;

    // Firestore Timestamp
    if (typeof (v as any)?.toDate === "function") return (v as any).toDate();

    if (typeof v === "string") {
        const d = new Date(v);
        return isNaN(d.getTime()) ? null : d;
    }

    if (v instanceof Date) return v;
    return null;
}

function normalizeStatus(v: unknown) {
    return String(v ?? "")
        .trim()
        .toUpperCase()
        .replace(/\s+/g, "_");
}

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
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
                tone === "strong" ? "border-white/14 bg-black/55 ring-white/10" : "border-white/10 bg-white/[0.06] ring-white/5",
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
        <span className={cx("inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold", cls)}>
      {Icon ? <Icon className="h-3.5 w-3.5 opacity-90" /> : null}
            {children}
    </span>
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
                      footer,
                  }: {
    title: string;
    value: React.ReactNode;
    subtitle?: string;
    icon: React.ComponentType<{ className?: string }>;
    tone?: "neutral" | "good" | "warn";
    hint?: string;
    footer?: React.ReactNode;
}) {
    const glow =
        tone === "good"
            ? "from-emerald-500/18 via-transparent to-transparent"
            : tone === "warn"
                ? "from-amber-500/18 via-transparent to-transparent"
                : "from-cyan-500/18 via-transparent to-transparent";

    const pillTone: "ok" | "warn" | "info" = tone === "good" ? "ok" : tone === "warn" ? "warn" : "info";

    return (
        <motion.div initial={{ opacity: 0, y: 12, filter: "blur(10px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: 0.35 }}>
            <GlassCard className="p-5">
                <div className={cx("pointer-events-none absolute inset-0 bg-gradient-to-br", glow)} />
                <div className="relative flex items-start justify-between gap-4">
                    <div className="min-w-0">
                        <Badge tone={pillTone} icon={Icon}>
                            {title}
                        </Badge>
                        <div className="mt-3 text-3xl font-semibold tracking-tight text-white">{value}</div>
                        {subtitle ? <div className="mt-1 text-sm text-white/70">{subtitle}</div> : null}
                    </div>

                    <div className="grid h-12 w-12 place-items-center rounded-2xl border border-white/12 bg-white/[0.06] text-white/90">
                        <Icon className="h-5 w-5" />
                    </div>
                </div>

                {hint ? <div className="relative mt-4 text-xs text-white/55">{hint}</div> : null}
                {footer ? <div className="relative mt-4">{footer}</div> : null}
            </GlassCard>
        </motion.div>
    );
}

function ProgressRow({
                         label,
                         value,
                         pct,
                         tone = "neutral",
                         icon: Icon,
                     }: {
    label: string;
    value: number;
    pct: number;
    tone?: "neutral" | "ok" | "warn" | "bad";
    icon?: React.ComponentType<{ className?: string }>;
}) {
    const barCls =
        tone === "ok"
            ? "from-emerald-400/60 to-emerald-400/15"
            : tone === "warn"
                ? "from-amber-400/60 to-amber-400/15"
                : tone === "bad"
                    ? "from-rose-400/60 to-rose-400/15"
                    : "from-cyan-400/60 to-cyan-400/15";

    const badgeCls =
        tone === "ok"
            ? "border-emerald-300/20 bg-emerald-500/10 text-emerald-100"
            : tone === "warn"
                ? "border-amber-300/20 bg-amber-500/10 text-amber-100"
                : tone === "bad"
                    ? "border-rose-300/20 bg-rose-500/10 text-rose-100"
                    : "border-white/10 bg-white/5 text-white/85";

    return (
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center justify-between gap-3">
        <span className={cx("inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold", badgeCls)}>
          {Icon ? <Icon className="h-3.5 w-3.5 opacity-90" /> : null}
            {label}
        </span>

                <div className="text-right">
                    <div className="text-lg font-semibold text-white">{value}</div>
                    <div className="text-[11px] text-white/55">{pct.toFixed(0)}%</div>
                </div>
            </div>

            <div className="mt-3 h-2 w-full rounded-full bg-white/10">
                <div className={cx("h-2 rounded-full bg-gradient-to-r motion-reduce:transition-none", barCls)} style={{ width: `${Math.min(100, Math.max(0, pct))}%`, transition: "width 260ms ease" }} />
            </div>
        </div>
    );
}

function Skeleton() {
    return (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
                <GlassCard key={i} className="p-5">
                    <div className="h-4 w-1/3 animate-pulse rounded bg-white/10 motion-reduce:animate-none" />
                    <div className="mt-3 h-8 w-2/3 animate-pulse rounded bg-white/10 motion-reduce:animate-none" />
                    <div className="mt-3 h-3 w-1/2 animate-pulse rounded bg-white/10 motion-reduce:animate-none" />
                </GlassCard>
            ))}
        </div>
    );
}

/* --------------------------------- page --------------------------------- */

export default function HoAnalyticsPage() {
    const [loading, setLoading] = React.useState(true);
    const [refreshing, setRefreshing] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);

    const [orders, setOrders] = React.useState<Order[]>([]);
    const [deliveries, setDeliveries] = React.useState<Delivery[]>([]);

    const load = React.useCallback(async () => {
        setError(null);
        setRefreshing(true);

        try {
            const [orderSnaps, deliverySnaps] = await Promise.all([getDocs(collection(db, "orders")), getDocs(collection(db, "deliveries"))]);

            // ✅ FIX: avoid duplicate `id` key (remove any `id` from stored data, then set from doc.id)
            const o: Order[] = orderSnaps.docs.map((d) => {
                const data = d.data() as Omit<Order, "id"> & { id?: string };
                const { id: _ignore, ...rest } = data;
                return { ...rest, id: d.id } as Order;
            });

            const del: Delivery[] = deliverySnaps.docs.map((d) => {
                const data = d.data() as Omit<Delivery, "id"> & { id?: string };
                const { id: _ignore, ...rest } = data;
                return { ...rest, id: d.id } as Delivery;
            });

            setOrders(o);
            setDeliveries(del);
        } catch (e: unknown) {
            const msg = e instanceof Error ? e.message : "Failed to load analytics.";
            setError(msg);
        } finally {
            setRefreshing(false);
            setLoading(false);
        }
    }, []);

    React.useEffect(() => {
        load();
    }, [load]);

    const todayStart = React.useMemo(() => startOfToday(), []);

    const ordersToday = React.useMemo(() => {
        return orders.filter((o) => {
            const d = toDate((o as any).createdAt);
            return !!d && d.getTime() >= todayStart.getTime();
        }).length;
    }, [orders, todayStart]);

    // Delivered orders: orders.status=DELIVERED OR deliveries.status=DELIVERED (unique orderId)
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

    const deliveredOrders = deliveredOrderIds.size;

    const pendingDeliveries = React.useMemo(() => {
        return deliveries.filter((d) => normalizeStatus((d as any).status) !== "DELIVERED").length;
    }, [deliveries]);

    const deliveredDeliveries = React.useMemo(() => {
        return deliveries.filter((d) => normalizeStatus((d as any).status) === "DELIVERED").length;
    }, [deliveries]);

    const info = React.useMemo(() => {
        const orderDelivered = orders.filter((o) => normalizeStatus((o as any).status) === "DELIVERED").length;
        const delDelivered = deliveries.filter((d) => normalizeStatus((d as any).status) === "DELIVERED").length;
        return { orderDelivered, delDelivered };
    }, [orders, deliveries]);

    const totalOrders = orders.length;
    const totalDeliveries = deliveries.length;

    const deliveryDonePct = totalDeliveries > 0 ? (deliveredDeliveries / totalDeliveries) * 100 : 0;
    const deliveredOrdersPct = totalOrders > 0 ? (deliveredOrders / totalOrders) * 100 : 0;

    // simple “pipeline health” meter
    const pipelineHealth = React.useMemo(() => {
        // heuristic: more delivered%, fewer pending deliveries => better
        const p = Math.min(100, Math.max(0, deliveredOrdersPct));
        const pendingPenalty = totalDeliveries > 0 ? (pendingDeliveries / totalDeliveries) * 35 : 0;
        return Math.max(0, Math.min(100, p - pendingPenalty + 18));
    }, [deliveredOrdersPct, totalDeliveries, pendingDeliveries]);

    const healthTone = pipelineHealth >= 75 ? "ok" : pipelineHealth >= 45 ? "warn" : "bad";

    return (
        <ProtectedRoute allowRoles={["ho"]}>
            <div className="relative mx-auto w-full max-w-6xl space-y-6">
                {/* Ambient */}
                <div className="pointer-events-none absolute inset-x-0 -top-10 -z-10 mx-auto h-80 max-w-6xl">
                    <div className="absolute left-1/2 top-0 h-72 w-72 -translate-x-1/2 rounded-full bg-cyan-500/10 blur-3xl" />
                    <div className="absolute right-8 top-12 h-72 w-72 rounded-full bg-indigo-500/10 blur-3xl" />
                </div>

                {/* Header */}
                <motion.div
                    initial={{ opacity: 0, y: 10, filter: "blur(10px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    transition={{ duration: 0.35 }}
                    className="flex flex-wrap items-start justify-between gap-3"
                >
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge icon={ShieldCheck}>Head Office</Badge>
                            <Badge tone="info" icon={Sparkles}>
                                Analytics
                            </Badge>
                            <Badge icon={Radar}>Live insights</Badge>
                        </div>

                        <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-2xl border border-white/12 bg-white/[0.06] text-white/90">
                <BarChart3 className="h-5 w-5" />
              </span>
                            <div>
                                <h1 className="text-2xl font-semibold text-white sm:text-3xl">Analytics</h1>
                                <p className="mt-1 text-sm text-white/70">Quick stats for orders and delivery pipeline.</p>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <Badge icon={ClipboardList}>Orders: {loading ? "…" : totalOrders}</Badge>
                        <OutlineButton onClick={load} disabled={refreshing} icon={refreshing ? Loader2 : RefreshCw} className={cx(refreshing && "opacity-90")}>
                            {refreshing ? "Refreshing…" : "Refresh"}
                        </OutlineButton>
                    </div>
                </motion.div>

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
                                        <div className="text-sm font-semibold text-white">Couldn’t load analytics</div>
                                        <div className="mt-1 text-sm text-white/70">{error}</div>
                                    </div>
                                </div>
                            </GlassCard>
                        </motion.div>
                    ) : null}
                </AnimatePresence>

                {/* Loading */}
                {loading ? (
                    <Skeleton />
                ) : (
                    <>
                        {/* Top KPIs */}
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            <StatCard
                                title="Orders Today"
                                value={ordersToday}
                                subtitle="Local start-of-day time"
                                icon={CalendarClock}
                                tone="neutral"
                                hint="Calculated using client timezone. For exact cross-timezone reporting, move to server queries."
                                footer={
                                    <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/65">
                    <span className="inline-flex items-center gap-2">
                      <Info className="h-4 w-4" />
                      Today starts at
                    </span>
                                        <span className="font-semibold text-white/85">{todayStart.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                                    </div>
                                }
                            />

                            <StatCard
                                title="Delivered Orders"
                                value={deliveredOrders}
                                subtitle="Unique orderIds delivered"
                                icon={CheckCircle2}
                                tone="good"
                                hint="Counts deliveries marked DELIVERED + orders with status DELIVERED."
                                footer={
                                    <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/65">
                    <span className="inline-flex items-center gap-2">
                      <TrendingUp className="h-4 w-4" />
                      Delivered rate
                    </span>
                                        <span className="font-semibold text-white/85">{deliveredOrdersPct.toFixed(0)}%</span>
                                    </div>
                                }
                            />

                            <StatCard
                                title="Pending Deliveries"
                                value={pendingDeliveries}
                                subtitle="Not marked DELIVERED"
                                icon={Truck}
                                tone={pendingDeliveries > 0 ? "warn" : "good"}
                                hint="This is the live delivery pipeline still in progress."
                                footer={
                                    <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/65">
                    <span className="inline-flex items-center gap-2">
                      <PackageCheck className="h-4 w-4" />
                      Delivery completion
                    </span>
                                        <span className="font-semibold text-white/85">{deliveryDonePct.toFixed(0)}%</span>
                                    </div>
                                }
                            />
                        </div>

                        {/* Pipeline health + notes */}
                        <div className="grid gap-4 lg:grid-cols-2">
                            <GlassCard className="p-5 sm:p-6">
                                <div className="flex items-start justify-between gap-3">
                                    <div>
                                        <div className="flex items-center gap-2">
                      <span className="grid h-10 w-10 place-items-center rounded-2xl border border-white/12 bg-white/[0.06] text-white/90">
                        <Activity className="h-5 w-5" />
                      </span>
                                            <div>
                                                <h2 className="text-lg font-semibold text-white">Pipeline Health</h2>
                                                <p className="mt-1 text-sm text-white/70">A quick indicator based on delivered rate + pending pressure.</p>
                                            </div>
                                        </div>
                                    </div>

                                    <Badge
                                        tone={healthTone === "ok" ? "ok" : healthTone === "warn" ? "warn" : "bad"}
                                        icon={healthTone === "ok" ? CheckCircle2 : AlertTriangle}
                                    >
                                        {pipelineHealth.toFixed(0)} / 100
                                    </Badge>
                                </div>

                                <div className="mt-5 rounded-2xl border border-white/10 bg-white/5 p-4">
                                    <div className="flex items-center justify-between text-xs text-white/65">
                                        <span>Health score</span>
                                        <span className="font-semibold text-white/85">{pipelineHealth.toFixed(0)}%</span>
                                    </div>
                                    <div className="mt-3 h-2 w-full rounded-full bg-white/10">
                                        <div
                                            className={cx(
                                                "h-2 rounded-full bg-gradient-to-r motion-reduce:transition-none",
                                                healthTone === "ok"
                                                    ? "from-emerald-400/60 to-emerald-400/15"
                                                    : healthTone === "warn"
                                                        ? "from-amber-400/60 to-amber-400/15"
                                                        : "from-rose-400/60 to-rose-400/15"
                                            )}
                                            style={{ width: `${pipelineHealth}%`, transition: "width 280ms ease" }}
                                        />
                                    </div>

                                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                        <ProgressRow
                                            label="Delivered Orders"
                                            value={deliveredOrders}
                                            pct={deliveredOrdersPct}
                                            tone={deliveredOrdersPct >= 60 ? "ok" : deliveredOrdersPct >= 30 ? "warn" : "bad"}
                                            icon={CheckCircle2}
                                        />
                                        <ProgressRow
                                            label="Pending Deliveries"
                                            value={pendingDeliveries}
                                            pct={totalDeliveries > 0 ? (pendingDeliveries / totalDeliveries) * 100 : 0}
                                            tone={pendingDeliveries === 0 ? "ok" : pendingDeliveries <= 3 ? "warn" : "bad"}
                                            icon={Truck}
                                        />
                                    </div>
                                </div>

                                <div className="mt-4 text-xs text-white/55">
                                    Tip: If delivered stays at 0, verify your app writes{" "}
                                    <span className="font-mono text-white/80">deliveries.status = "DELIVERED"</span> and each delivery has a valid{" "}
                                    <span className="font-mono text-white/80">orderId</span>.
                                </div>
                            </GlassCard>

                            <GlassCard className="p-5 sm:p-6">
                                <div className="flex items-start justify-between gap-3">
                                    <div>
                                        <div className="flex items-center gap-2">
                      <span className="grid h-10 w-10 place-items-center rounded-2xl border border-white/12 bg-white/[0.06] text-white/90">
                        <Info className="h-5 w-5" />
                      </span>
                                            <div>
                                                <h2 className="text-lg font-semibold text-white">Notes & Debug</h2>
                                                <p className="mt-1 text-sm text-white/70">Understand why counts might show 0.</p>
                                            </div>
                                        </div>
                                    </div>

                                    <Badge icon={Sparkles}>Client computed</Badge>
                                </div>

                                <ul className="mt-5 list-disc space-y-2 pl-5 text-sm text-white/70">
                                    <li>
                                        Reads from <b>orders</b> and <b>deliveries</b> and calculates stats client-side.
                                    </li>
                                    <li>
                                        If you only update <b>deliveries.status</b> (not <b>orders.status</b>), “Delivered Orders” will still be correct.
                                    </li>
                                    <li>For exact daily stats across timezones, use server-side queries (advanced).</li>
                                </ul>

                                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                                    <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                                        <div className="text-xs text-white/55">Orders total</div>
                                        <div className="mt-2 text-xl font-semibold text-white">{orders.length}</div>
                                    </div>
                                    <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                                        <div className="text-xs text-white/55">Orders status=DELIVERED</div>
                                        <div className="mt-2 text-xl font-semibold text-white">{info.orderDelivered}</div>
                                    </div>
                                    <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                                        <div className="text-xs text-white/55">Deliveries status=DELIVERED</div>
                                        <div className="mt-2 text-xl font-semibold text-white">{info.delDelivered}</div>
                                    </div>
                                </div>

                                <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-4 text-xs text-white/65">
                                    Extra: Delivered Deliveries = <span className="font-semibold text-white">{deliveredDeliveries}</span>
                                </div>
                            </GlassCard>
                        </div>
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