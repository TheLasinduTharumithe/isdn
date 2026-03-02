"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import "leaflet/dist/leaflet.css";

import { AnimatePresence, motion } from "framer-motion";
import {
    ArrowUpRight,
    Clock,
    Compass,
    MapPin,
    Navigation,
    Route as RouteIcon,
    ShieldCheck,
    Sparkles,
    Truck,
    RefreshCw,
    AlertTriangle,
    Loader2,
} from "lucide-react";

export type LatLng = { lat: number; lng: number };

export type MapMarker = {
    id: string;
    position: LatLng;
    title: string;
    description?: string;
};

type Props = {
    center: LatLng;
    zoom?: number;
    markers?: MapMarker[];
    /** Optional path polyline (fallback / straight line or precomputed route points) */
    path?: LatLng[];
    className?: string;

    /** Optional header/title area shown above the map */
    header?: React.ReactNode;
    title?: string;
    subtitle?: string;

    /**
     * If true, and markers contain "driver" + "customer", we fetch a real road route
     * and show live distance/time + road polyline. Defaults to true.
     */
    enableRoadRouting?: boolean;
};

/** -------------------- react-leaflet pieces (client only) ------------------- */
const MapContainer = dynamic(() => import("react-leaflet").then((m) => m.MapContainer), { ssr: false });
const TileLayer = dynamic(() => import("react-leaflet").then((m) => m.TileLayer), { ssr: false });
const Marker = dynamic(() => import("react-leaflet").then((m) => m.Marker), { ssr: false });
const Popup = dynamic(() => import("react-leaflet").then((m) => m.Popup), { ssr: false });
const Polyline = dynamic(() => import("react-leaflet").then((m) => m.Polyline), { ssr: false });
const CircleMarker = dynamic(() => import("react-leaflet").then((m) => m.CircleMarker), { ssr: false });

type LeafletNS = typeof import("leaflet");

/** ✅ IMPORTANT: Strongly type FitBounds props (fixes build error) */
type FitBoundsProps = {
    points: LatLng[];
    padding?: [number, number];
    maxZoom?: number;
    enabled?: boolean;
};

/**
 * Fit bounds helper using useMap (client only)
 * - Avoids needing MapContainer whenCreated/ref typing issues
 * - Works reliably with next/dynamic + react-leaflet
 */
const FitBounds = dynamic<FitBoundsProps>(
    async () => {
        const rl = await import("react-leaflet");
        const L = await import("leaflet");
        const useMap = rl.useMap;

        function FitBoundsInner({
                                    points,
                                    padding = [26, 26],
                                    maxZoom = 16,
                                    enabled = true,
                                }: FitBoundsProps) {
            const map = useMap();

            React.useEffect(() => {
                if (!enabled) return;
                if (!points || points.length < 2) return;

                try {
                    const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng] as [number, number]));
                    setTimeout(() => {
                        try {
                            map.invalidateSize();
                        } catch {}
                        try {
                            map.fitBounds(bounds, { padding, maxZoom });
                        } catch {}
                    }, 0);
                } catch {
                    // ignore
                }
            }, [enabled, map, maxZoom, padding, points]);

            return null;
        }

        return FitBoundsInner;
    },
    { ssr: false }
);

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function formatKm(meters: number) {
    if (!Number.isFinite(meters)) return "—";
    const km = meters / 1000;
    return km < 1 ? `${Math.round(meters)} m` : `${km.toFixed(1)} km`;
}

function formatEta(seconds: number) {
    if (!Number.isFinite(seconds)) return "—";
    const mins = Math.max(0, Math.round(seconds / 60));
    if (mins < 60) return `${mins} min`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h ${m}m`;
}

function haversineMeters(a: LatLng, b: LatLng) {
    const R = 6371000;
    const toRad = (d: number) => (d * Math.PI) / 180;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const lat1 = toRad(a.lat);
    const lat2 = toRad(b.lat);
    const x =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
}

type RouteState = {
    loading: boolean;
    error: string | null;
    distanceMeters: number | null;
    durationSeconds: number | null;
    polyline: Array<[number, number]> | null; // [lat,lng]
    mode: "road" | "fallback" | "none";
    updatedAt: number | null;
};

async function fetchOsrmRoute(from: LatLng, to: LatLng, signal: AbortSignal) {
    const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson&alternatives=false&steps=false`;
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error(`Routing failed (${res.status})`);
    const data = await res.json();
    const route = data?.routes?.[0];
    if (!route) throw new Error("No route found");
    const coords: Array<[number, number]> = route.geometry?.coordinates ?? []; // [lon,lat]
    const latlng: Array<[number, number]> = coords.map(([lon, lat]) => [lat, lon]);
    return {
        distanceMeters: Number(route.distance),
        durationSeconds: Number(route.duration),
        polyline: latlng,
    };
}

function toGoogleNavUrl(from: LatLng, to: LatLng) {
    return `https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lng}&destination=${to.lat},${to.lng}&travelmode=driving`;
}

function toOsmNavUrl(from: LatLng, to: LatLng) {
    return `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${from.lat}%2C${from.lng}%3B${to.lat}%2C${to.lng}`;
}

/* ---------------- UI atoms ---------------- */

function GlassPanel({
                        className,
                        children,
                        tone = "default",
                    }: {
    className?: string;
    children: React.ReactNode;
    tone?: "default" | "strong";
}) {
    const base =
        "relative overflow-hidden rounded-3xl border backdrop-blur-2xl ring-1 shadow-[0_26px_100px_-60px_rgba(0,0,0,0.95)]";
    const skin =
        tone === "strong"
            ? "border-white/14 bg-black/55 ring-white/10"
            : "border-white/10 bg-white/[0.06] ring-white/5";

    return (
        <div className={cx(base, skin, className)}>
            <div className="pointer-events-none absolute -top-20 -right-24 h-56 w-56 rounded-full bg-cyan-500/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-indigo-500/10 blur-3xl" />
            {children}
        </div>
    );
}

function Pill({
                  icon: Icon,
                  tone = "neutral",
                  children,
              }: {
    icon?: any;
    tone?: "neutral" | "good" | "warn" | "bad";
    children: React.ReactNode;
}) {
    const cls =
        tone === "good"
            ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-100"
            : tone === "warn"
                ? "border-amber-500/25 bg-amber-500/10 text-amber-100"
                : tone === "bad"
                    ? "border-red-500/25 bg-red-500/10 text-red-100"
                    : "border-white/10 bg-white/[0.05] text-white/80";

    return (
        <span className={cx("inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold", cls)}>
      {Icon ? <Icon className="h-3.5 w-3.5 opacity-90" /> : null}
            {children}
    </span>
    );
}

function EmptyState({ subtitle }: { subtitle?: string }) {
    return (
        <div className="absolute inset-0 z-[500] flex items-center justify-center p-6">
            <GlassPanel className="w-full max-w-md p-5" tone="strong">
                <div className="flex items-start gap-3">
                    <div className="mt-0.5 grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-white/[0.06] text-white/80">
                        <MapPin className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                        <div className="text-sm font-semibold text-white/95">No markers to display</div>
                        <p className="mt-1 text-sm text-white/80">
                            {subtitle ?? "Once locations are available, pins will appear on the map."}
                        </p>
                        <div className="mt-3 text-xs text-white/65">
                            Tip: Ensure your data includes <span className="font-mono text-white/90">lat</span> and{" "}
                            <span className="font-mono text-white/90">lng</span>.
                        </div>
                    </div>
                </div>
            </GlassPanel>
        </div>
    );
}

/* ---------------- Component ---------------- */

export default function MapView({
                                    center,
                                    zoom = 12,
                                    markers = [],
                                    path,
                                    className,
                                    header,
                                    title,
                                    subtitle,
                                    enableRoadRouting = true,
                                }: Props) {
    const [ready, setReady] = React.useState(false);
    const [Lmod, setLmod] = React.useState<LeafletNS | null>(null);

    const [route, setRoute] = React.useState<RouteState>({
        loading: false,
        error: null,
        distanceMeters: null,
        durationSeconds: null,
        polyline: null,
        mode: "none",
        updatedAt: null,
    });

    const [routeAnimKey, setRouteAnimKey] = React.useState(0);

    React.useEffect(() => {
        let alive = true;

        (async () => {
            const L = await import("leaflet");
            if (!alive) return;

            // Fix default icons (Next friendly)
            // @ts-ignore
            delete (L.Icon.Default.prototype as any)._getIconUrl;

            L.Icon.Default.mergeOptions({
                iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
                iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
                shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
            });

            setLmod(L);
            setReady(true);
        })();

        return () => {
            alive = false;
        };
    }, []);

    const showHeader = Boolean(header || title || subtitle);
    const hasMarkers = markers.length > 0;

    const rdcMarker = React.useMemo(() => markers.find((m) => m.id === "rdc") ?? null, [markers]);
    const customerMarker = React.useMemo(() => markers.find((m) => m.id === "customer") ?? null, [markers]);
    const driverMarker = React.useMemo(() => markers.find((m) => m.id === "driver") ?? null, [markers]);

    const routeFrom = driverMarker?.position ?? null;
    const routeTo = customerMarker?.position ?? null;

    const bikeIcon = React.useMemo(() => {
        if (!Lmod) return undefined;

        const html = `
      <div class="isdn-driver">
        <div class="isdn-driver__pulse"></div>
        <div class="isdn-driver__core" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none">
            <path d="M6.5 15.5a3 3 0 1 0 0 .01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            <path d="M17.5 15.5a3 3 0 1 0 0 .01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            <path d="M10 6h3l2 4h-4l-1.5 3.2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M9.5 10H6l2 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>
      </div>
    `;

        return Lmod.divIcon({
            className: "isdn-driver-wrap",
            html,
            iconSize: [46, 46],
            iconAnchor: [23, 36],
            popupAnchor: [0, -30],
        });
    }, [Lmod]);

    const pinIcon = React.useCallback(
        (kind: "rdc" | "customer") => {
            if (!Lmod) return undefined;

            const label = kind === "rdc" ? "RDC" : "C";
            const tone =
                kind === "rdc"
                    ? "border-white/15 bg-white/90 text-slate-950"
                    : "border-cyan-400/30 bg-cyan-400/10 text-cyan-50";

            const html = `
        <div class="isdn-pin ${tone}">
          <div class="isdn-pin__dot"></div>
          <div class="isdn-pin__label">${label}</div>
        </div>
      `;

            return Lmod.divIcon({
                className: "isdn-pin-wrap",
                html,
                iconSize: [40, 40],
                iconAnchor: [20, 36],
                popupAnchor: [0, -30],
            });
        },
        [Lmod]
    );

    const refetchRoute = React.useCallback(async () => {
        if (!ready) return;
        if (!enableRoadRouting) return;
        if (!routeFrom || !routeTo) return;

        const ac = new AbortController();
        try {
            setRoute((s) => ({ ...s, loading: true, error: null, mode: "road" }));
            const r = await fetchOsrmRoute(routeFrom, routeTo, ac.signal);
            setRoute({
                loading: false,
                error: null,
                distanceMeters: r.distanceMeters,
                durationSeconds: r.durationSeconds,
                polyline: r.polyline,
                mode: "road",
                updatedAt: Date.now(),
            });
            setRouteAnimKey((k) => k + 1);
        } catch (e: any) {
            const fallback = haversineMeters(routeFrom, routeTo);
            setRoute({
                loading: false,
                error: e?.message ?? "Routing failed",
                distanceMeters: fallback,
                durationSeconds: null,
                polyline: null,
                mode: "fallback",
                updatedAt: Date.now(),
            });
            setRouteAnimKey((k) => k + 1);
        } finally {
            ac.abort();
        }
    }, [ready, enableRoadRouting, routeFrom?.lat, routeFrom?.lng, routeTo?.lat, routeTo?.lng]);

    React.useEffect(() => {
        if (!ready) return;
        if (!enableRoadRouting) return;
        if (!routeFrom || !routeTo) {
            setRoute({
                loading: false,
                error: null,
                distanceMeters: null,
                durationSeconds: null,
                polyline: null,
                mode: "none",
                updatedAt: null,
            });
            return;
        }

        const ac = new AbortController();
        const t = setTimeout(async () => {
            try {
                setRoute((s) => ({ ...s, loading: true, error: null, mode: "road" }));
                const r = await fetchOsrmRoute(routeFrom, routeTo, ac.signal);
                setRoute({
                    loading: false,
                    error: null,
                    distanceMeters: r.distanceMeters,
                    durationSeconds: r.durationSeconds,
                    polyline: r.polyline,
                    mode: "road",
                    updatedAt: Date.now(),
                });
                setRouteAnimKey((k) => k + 1);
            } catch (e: any) {
                const fallback = haversineMeters(routeFrom, routeTo);
                setRoute({
                    loading: false,
                    error: e?.message ?? "Routing failed",
                    distanceMeters: fallback,
                    durationSeconds: null,
                    polyline: null,
                    mode: "fallback",
                    updatedAt: Date.now(),
                });
                setRouteAnimKey((k) => k + 1);
            }
        }, 350);

        return () => {
            clearTimeout(t);
            ac.abort();
        };
    }, [ready, enableRoadRouting, routeFrom?.lat, routeFrom?.lng, routeTo?.lat, routeTo?.lng]);

    const polyline = React.useMemo(() => {
        if (route.polyline && route.polyline.length >= 2) return route.polyline;
        if (!path || path.length < 2) return null;
        return path.map((p) => [p.lat, p.lng] as [number, number]);
    }, [route.polyline, path]);

    const fitPoints: LatLng[] = React.useMemo(() => {
        const pts: LatLng[] = [];
        if (rdcMarker) pts.push(rdcMarker.position);
        if (driverMarker) pts.push(driverMarker.position);
        if (customerMarker) pts.push(customerMarker.position);
        if (!pts.length) pts.push(center);
        return pts;
    }, [rdcMarker, driverMarker, customerMarker, center]);

    const distanceLabel =
        route.distanceMeters != null
            ? formatKm(route.distanceMeters)
            : routeFrom && routeTo
                ? formatKm(haversineMeters(routeFrom, routeTo))
                : "—";

    const etaLabel = route.durationSeconds != null ? formatEta(route.durationSeconds) : "—";

    const googleNavHref = React.useMemo(() => {
        if (!routeFrom || !routeTo) return null;
        return toGoogleNavUrl(routeFrom, routeTo);
    }, [routeFrom?.lat, routeFrom?.lng, routeTo?.lat, routeTo?.lng]);

    const osmNavHref = React.useMemo(() => {
        if (!routeFrom || !routeTo) return null;
        return toOsmNavUrl(routeFrom, routeTo);
    }, [routeFrom?.lat, routeFrom?.lng, routeTo?.lat, routeTo?.lng]);

    const routeTone: "good" | "warn" | "neutral" =
        route.loading ? "neutral" : route.mode === "road" ? "good" : route.mode === "fallback" ? "warn" : "neutral";

    return (
        <section
            className={cx(
                "relative z-0 w-full overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-[#050B18] via-[#050B18] to-black",
                "shadow-[0_30px_120px_-70px_rgba(0,0,0,0.95)]",
                className
            )}
        >
            <div className="pointer-events-none absolute inset-0 -z-10">
                <div className="absolute -top-24 left-1/2 h-[28rem] w-[28rem] -translate-x-1/2 rounded-full bg-cyan-500/10 blur-3xl" />
                <div className="absolute -bottom-24 right-12 h-[24rem] w-[24rem] rounded-full bg-indigo-500/10 blur-3xl" />
            </div>

            {showHeader ? (
                <header className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 px-6 py-5">
                    <div className="min-w-0">
                        {title ? (
                            <div className="flex items-center gap-2">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06] text-white/80">
                  <Sparkles className="h-5 w-5" />
                </span>
                                <h3 className="text-sm font-semibold text-white/90">{title}</h3>
                            </div>
                        ) : null}
                        {subtitle ? <p className="mt-2 text-xs text-white/55">{subtitle}</p> : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {header ? <div className="shrink-0">{header}</div> : null}
                        <Pill icon={ShieldCheck}>Secure</Pill>

                        <button
                            type="button"
                            onClick={refetchRoute}
                            disabled={!enableRoadRouting || !routeFrom || !routeTo || route.loading}
                            className={cx(
                                "inline-flex items-center gap-2 rounded-2xl border px-3 py-2 text-xs font-semibold",
                                "border-white/10 bg-white/[0.06] text-white/80 hover:bg-white/[0.10]",
                                "transition motion-reduce:transition-none",
                                (!enableRoadRouting || !routeFrom || !routeTo) && "opacity-50 cursor-not-allowed",
                                route.loading && "opacity-70 cursor-wait"
                            )}
                            title="Refresh OSRM route"
                        >
                            {route.loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                            Refresh route
                        </button>
                    </div>
                </header>
            ) : null}

            <div className="relative h-[520px]">
                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[600] h-44 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />

                {ready ? (
                    <>
                        <div className="absolute inset-0">
                            <MapContainer center={[center.lat, center.lng]} zoom={zoom} className="h-full w-full">
                                <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

                                {/* ✅ Auto-fit bounds */}
                                <FitBounds points={fitPoints} enabled={fitPoints.length >= 2} />

                                {markers.map((m) => {
                                    if (m.id === "driver") {
                                        return (
                                            <Marker key={m.id} position={[m.position.lat, m.position.lng]} icon={bikeIcon as any}>
                                                <Popup>
                                                    <div className="text-sm">
                                                        <div className="font-semibold text-gray-900">{m.title}</div>
                                                        {m.description ? <div className="mt-1 text-gray-600">{m.description}</div> : null}

                                                        {customerMarker ? (
                                                            <>
                                                                <div className="mt-2 rounded-lg border border-gray-200 bg-gray-50 px-2 py-1 text-xs text-gray-700">
                                                                    <div className="flex items-center justify-between gap-2">
                                                                        <span>Distance to customer</span>
                                                                        <span className="font-semibold">{distanceLabel}</span>
                                                                    </div>
                                                                    <div className="mt-1 flex items-center justify-between gap-2">
                                                                        <span>ETA</span>
                                                                        <span className="font-semibold">{etaLabel}</span>
                                                                    </div>
                                                                </div>

                                                                <div className="mt-2 flex flex-wrap gap-2">
                                                                    {googleNavHref ? (
                                                                        <a
                                                                            href={googleNavHref}
                                                                            target="_blank"
                                                                            rel="noreferrer"
                                                                            className="inline-flex items-center justify-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-900 shadow-sm hover:bg-gray-50"
                                                                        >
                                                                            Navigate (Google) <ArrowUpRight className="h-3.5 w-3.5" />
                                                                        </a>
                                                                    ) : null}
                                                                    {osmNavHref ? (
                                                                        <a
                                                                            href={osmNavHref}
                                                                            target="_blank"
                                                                            rel="noreferrer"
                                                                            className="inline-flex items-center justify-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-900 shadow-sm hover:bg-gray-50"
                                                                        >
                                                                            Navigate (OSRM) <ArrowUpRight className="h-3.5 w-3.5" />
                                                                        </a>
                                                                    ) : null}
                                                                </div>

                                                                <div className="mt-2 text-[11px] text-gray-500">
                                                                    Tip: Keep updating driver live location for accurate routing.
                                                                </div>
                                                            </>
                                                        ) : null}
                                                    </div>
                                                </Popup>
                                            </Marker>
                                        );
                                    }

                                    const kind = m.id === "customer" ? "customer" : m.id === "rdc" ? "rdc" : null;

                                    return (
                                        <Marker
                                            key={m.id}
                                            position={[m.position.lat, m.position.lng]}
                                            icon={kind ? (pinIcon(kind) as any) : undefined}
                                        >
                                            <Popup>
                                                <div className="text-sm">
                                                    <div className="font-semibold text-gray-900">{m.title}</div>
                                                    {m.description ? <div className="mt-1 text-gray-600">{m.description}</div> : null}
                                                </div>
                                            </Popup>
                                        </Marker>
                                    );
                                })}

                                {customerMarker ? (
                                    <CircleMarker
                                        center={[customerMarker.position.lat, customerMarker.position.lng]}
                                        radius={18}
                                        pathOptions={{
                                            color: "#22d3ee",
                                            weight: 2,
                                            opacity: 0.35,
                                            fillColor: "#22d3ee",
                                            fillOpacity: 0.08,
                                        }}
                                    />
                                ) : null}

                                {polyline ? (
                                    <Polyline
                                        key={routeAnimKey}
                                        positions={polyline}
                                        pathOptions={{
                                            color: "#22d3ee",
                                            weight: 5,
                                            opacity: 0.85,
                                            lineCap: "round",
                                            lineJoin: "round",
                                        }}
                                    />
                                ) : null}
                            </MapContainer>
                        </div>

                        {!hasMarkers ? <EmptyState subtitle={subtitle} /> : null}

                        <AnimatePresence>
                            {enableRoadRouting && driverMarker && customerMarker ? (
                                <motion.div
                                    initial={{ opacity: 0, y: 24, filter: "blur(8px)" }}
                                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                                    exit={{ opacity: 0, y: 24, filter: "blur(8px)" }}
                                    transition={{ duration: 0.35 }}
                                    className="pointer-events-none absolute bottom-4 left-4 right-4 z-[800]"
                                >
                                    <GlassPanel tone="strong" className="pointer-events-auto mx-auto max-w-4xl p-4 sm:p-5">
                                        <div className="flex flex-wrap items-start justify-between gap-4">
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2">
                          <span className="grid h-10 w-10 place-items-center rounded-2xl border border-white/12 bg-white/[0.07] text-white">
                            <Truck className="h-5 w-5" />
                          </span>
                                                    <div className="min-w-0">
                                                        <div className="text-sm font-semibold text-white">Logistics coming to you</div>
                                                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/80">
                              <span className="truncate">
                                {route.mode === "road"
                                    ? "OSRM road route"
                                    : route.mode === "fallback"
                                        ? "Approx. straight-line"
                                        : "—"}
                              </span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {route.error ? (
                                                    <div className="mt-3 flex items-start gap-2 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-100">
                                                        <AlertTriangle className="mt-0.5 h-4 w-4" />
                                                        <div className="min-w-0">
                                                            <div className="font-semibold">Routing note</div>
                                                            <div className="mt-0.5 opacity-90">{route.error}</div>
                                                        </div>
                                                    </div>
                                                ) : null}
                                            </div>

                                            <div className="flex flex-wrap items-center gap-3">
                                                <div className="text-right">
                                                    <div className="flex items-center justify-end gap-1 text-xs text-white/75">
                                                        <RouteIcon className="h-3.5 w-3.5" /> Distance
                                                    </div>
                                                    <div className="text-base font-semibold text-white">{distanceLabel}</div>
                                                </div>

                                                <div className="h-10 w-px bg-white/10" />

                                                <div className="text-right">
                                                    <div className="flex items-center justify-end gap-1 text-xs text-white/75">
                                                        <Clock className="h-3.5 w-3.5" /> ETA
                                                    </div>
                                                    <div className="text-base font-semibold text-white">{etaLabel}</div>
                                                </div>

                                                <div className="h-10 w-px bg-white/10" />

                                                <Pill
                                                    icon={route.loading ? Loader2 : route.mode === "road" ? Compass : Sparkles}
                                                    tone={routeTone === "good" ? "good" : routeTone === "warn" ? "warn" : "neutral"}
                                                >
                                                    {route.loading ? "Updating…" : route.mode === "road" ? "Live (OSRM)" : route.mode === "fallback" ? "Approx" : "—"}
                                                </Pill>

                                                <div className="flex flex-wrap gap-2">
                                                    {googleNavHref ? (
                                                        <a
                                                            href={googleNavHref}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-cyan-500/90 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition motion-reduce:transition-none"
                                                        >
                                                            <Navigation className="h-4 w-4" />
                                                            Navigate
                                                        </a>
                                                    ) : null}
                                                </div>
                                            </div>

                                            {route.updatedAt ? (
                                                <div className="w-full pt-2 text-[11px] text-white/70">
                                                    Last updated: {new Date(route.updatedAt).toLocaleTimeString()}
                                                </div>
                                            ) : null}
                                        </div>
                                    </GlassPanel>
                                </motion.div>
                            ) : null}
                        </AnimatePresence>

                        <style jsx>{`
              :global(.isdn-pin-wrap),
              :global(.isdn-driver-wrap) {
                background: transparent !important;
                border: none !important;
              }

              :global(.isdn-pin) {
                position: relative;
                height: 36px;
                width: 36px;
                border-radius: 16px;
                border: 1px solid;
                display: grid;
                place-items: center;
                box-shadow: 0 18px 40px rgba(0, 0, 0, 0.25);
                transform: translateY(-2px);
                backdrop-filter: blur(10px);
              }
              :global(.isdn-pin__dot) {
                position: absolute;
                top: 7px;
                height: 8px;
                width: 8px;
                border-radius: 999px;
                background: currentColor;
                opacity: 0.75;
              }
              :global(.isdn-pin__label) {
                font-size: 12px;
                font-weight: 800;
                line-height: 1;
                margin-top: 6px;
                letter-spacing: 0.02em;
              }

              :global(.isdn-driver) {
                position: relative;
                height: 46px;
                width: 46px;
              }
              :global(.isdn-driver__core) {
                position: absolute;
                inset: 0;
                display: grid;
                place-items: center;
                border-radius: 18px;
                border: 1px solid rgba(34, 211, 238, 0.35);
                background: rgba(10, 18, 35, 0.92);
                color: rgba(125, 211, 252, 0.95);
                box-shadow: 0 18px 44px rgba(0, 0, 0, 0.35);
                transform: translateY(-2px);
              }
              :global(.isdn-driver__core svg) {
                width: 22px;
                height: 22px;
              }
              :global(.isdn-driver__pulse) {
                position: absolute;
                left: 50%;
                top: 50%;
                width: 46px;
                height: 46px;
                transform: translate(-50%, -50%);
                border-radius: 999px;
                background: rgba(34, 211, 238, 0.18);
                animation: isdnPulse 1.6s ease-in-out infinite;
              }

              @keyframes isdnPulse {
                0% {
                  transform: translate(-50%, -50%) scale(0.85);
                  opacity: 0.7;
                }
                70% {
                  transform: translate(-50%, -50%) scale(1.28);
                  opacity: 0.06;
                }
                100% {
                  transform: translate(-50%, -50%) scale(1.28);
                  opacity: 0;
                }
              }

              @media (prefers-reduced-motion: reduce) {
                :global(.isdn-driver__pulse) {
                  animation: none !important;
                }
              }
            `}</style>
                    </>
                ) : (
                    <div className="flex h-full w-full items-center justify-center">
                        <motion.div
                            initial={{ opacity: 0, y: 10, filter: "blur(10px)" }}
                            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                            className="w-full max-w-md px-6 text-center"
                        >
                            <div className="mx-auto grid h-12 w-12 place-items-center rounded-3xl border border-white/10 bg-white/[0.06] text-white/85">
                                <Loader2 className="h-6 w-6 animate-spin" />
                            </div>
                            <div className="mt-4 text-sm font-semibold text-white/90">Loading map…</div>
                            <div className="mt-1 text-sm text-white/60">Preparing tiles, markers, and routing</div>
                            <div className="mt-5 h-2 w-full overflow-hidden rounded-full bg-white/10">
                                <div className="h-full w-1/2 animate-pulse rounded-full bg-white/25" />
                            </div>
                            <style jsx>{`
                @media (prefers-reduced-motion: reduce) {
                  :global(.animate-pulse) {
                    animation: none !important;
                  }
                }
              `}</style>
                        </motion.div>
                    </div>
                )}
            </div>
        </section>
    );
}