// src/app/customer/checkout/page.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { onAuthStateChanged } from "firebase/auth";

import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
    ArrowLeft,
    CheckCircle2,
    ChevronRight,
    CreditCard,
    Loader2,
    MapPin,
    Package,
    ShieldCheck,
    ShoppingCart,
    Sparkles,
    Truck,
} from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";
import { auth } from "@/lib/firebase";
import { createOrder } from "@/services/orders.service";
import type { OrderItem } from "@/types";

import "leaflet/dist/leaflet.css";

type CartItem = {
    productId: string;
    name: string;
    unitPrice: number;
    qty: number;
};

type LatLng = { lat: number; lng: number };

type GeoStatus = "idle" | "locating" | "denied" | "unavailable" | "ready" | "error";

type DeliveryMapProps = {
    center: LatLng;
    picked: LatLng | null;
    current: LatLng | null;
    onPick: (p: LatLng) => void;
    onUseMyLocation: () => void;
    geolocationStatus: GeoStatus;
};

const CART_KEY = "isdn_cart";

/* ---------------- Helpers ---------------- */

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function pluralize(n: number, singular: string, plural?: string) {
    const p = plural ?? `${singular}s`;
    return n === 1 ? singular : p;
}

function formatMoney(value: number) {
    return `LKR ${Number(value || 0).toFixed(2)}`;
}

function readCart(): CartItem[] {
    if (typeof window === "undefined") return [];
    try {
        const raw = localStorage.getItem(CART_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);

        if (!Array.isArray(parsed)) return [];
        return parsed
            .map((x: any) => ({
                productId: String(x?.productId ?? ""),
                name: String(x?.name ?? ""),
                unitPrice: Number(x?.unitPrice ?? 0),
                qty: Math.max(1, Number(x?.qty ?? 1)),
            }))
            .filter((x) => x.productId && x.name && Number.isFinite(x.unitPrice) && Number.isFinite(x.qty));
    } catch {
        return [];
    }
}

function clearCart() {
    if (typeof window === "undefined") return;
    localStorage.removeItem(CART_KEY);
}

/* ---------------- Motion ---------------- */

const fadeUp = {
    hidden: { opacity: 0, y: 14, filter: "blur(6px)" },
    show: { opacity: 1, y: 0, filter: "blur(0px)" },
};

const stagger = {
    hidden: {},
    show: { transition: { staggerChildren: 0.07, delayChildren: 0.03 } },
};

function GlassCard({ className, children }: { className?: string; children: React.ReactNode }) {
    return (
        <div
            className={cx(
                "relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06] backdrop-blur-xl",
                "shadow-[0_22px_90px_-52px_rgba(0,0,0,0.85)] ring-1 ring-white/5",
                className
            )}
        >
            <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-cyan-500/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-28 -left-28 h-72 w-72 rounded-full bg-indigo-500/10 blur-3xl" />
            {children}
        </div>
    );
}

function StepPill({
                      icon,
                      label,
                      active,
                      done,
                  }: {
    icon: React.ReactNode;
    label: string;
    active?: boolean;
    done?: boolean;
}) {
    return (
        <div
            className={cx(
                "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold backdrop-blur",
                active
                    ? "border-cyan-500/25 bg-cyan-500/10 text-cyan-100"
                    : done
                        ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-100"
                        : "border-white/10 bg-white/[0.05] text-white/70"
            )}
        >
      <span
          className={cx(
              "grid h-6 w-6 place-items-center rounded-full border",
              active
                  ? "border-cyan-500/25 bg-cyan-500/15"
                  : done
                      ? "border-emerald-500/25 bg-emerald-500/15"
                      : "border-white/10 bg-white/[0.06]"
          )}
      >
        {icon}
      </span>
            {label}
        </div>
    );
}

function SkeletonBlock() {
    return (
        <GlassCard className="p-6">
            <div className="h-6 w-1/2 animate-pulse rounded bg-white/10" />
            <div className="mt-4 h-4 w-2/3 animate-pulse rounded bg-white/10" />
            <div className="mt-2 h-4 w-1/3 animate-pulse rounded bg-white/10" />
            <div className="relative mt-5 h-1 w-full overflow-hidden rounded-full bg-white/10">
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
        <motion.div variants={fadeUp} className="mt-4">
            <GlassCard className="border-red-500/20 bg-red-500/10 p-5">
                <p className="text-sm font-semibold text-red-50">Checkout error</p>
                <p className="mt-1 text-sm text-red-100/80">{message}</p>
            </GlassCard>
        </motion.div>
    );
}

/* ---------------- Leaflet Map (dynamic) ---------------- */
const DeliveryMap = dynamic<DeliveryMapProps>(
    async () => {
        const { useEffect } = await import("react");
        const { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } = await import("react-leaflet");

        // ✅ leafet ESM-safe import
        const LeafletMod: any = await import("leaflet");
        const L = LeafletMod?.default ?? LeafletMod;

        const DefaultIcon = new L.Icon({
            iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
            iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
            shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
            iconSize: [25, 41],
            iconAnchor: [12, 41],
            popupAnchor: [1, -34],
            shadowSize: [41, 41],
        });

        const CurrentIcon = new L.DivIcon({
            className: "",
            html: `
        <div style="
          width:18px;height:18px;border-radius:999px;
          background:rgba(34,211,238,.95);
          border:3px solid rgba(255,255,255,.92);
          box-shadow:0 10px 30px rgba(0,0,0,.45);
        "></div>
      `,
            iconSize: [18, 18],
            iconAnchor: [9, 9],
        });

        function ClickToSet({ onPick }: { onPick: (p: LatLng) => void }) {
            useMapEvents({
                click(e: any) {
                    onPick({ lat: e.latlng.lat, lng: e.latlng.lng });
                },
            });
            return null;
        }

        function Recenter({ center }: { center: LatLng }) {
            const map = useMap();
            useEffect(() => {
                if (!map) return;
                map.setView([center.lat, center.lng], map.getZoom(), { animate: true });
                // eslint-disable-next-line react-hooks/exhaustive-deps
            }, [center.lat, center.lng]);
            return null;
        }

        const DeliveryMapInner = ({
                                      center,
                                      picked,
                                      current,
                                      onPick,
                                      onUseMyLocation,
                                      geolocationStatus,
                                  }: DeliveryMapProps) => {
            const canUseMyLocation = geolocationStatus === "ready" && !!current;

            return (
                <GlassCard className="overflow-hidden">
                    <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
                        <div className="flex items-center gap-3">
                            <div className="grid h-11 w-11 place-items-center rounded-3xl border border-white/10 bg-white/[0.06] text-white/85">
                                <MapPin className="h-5 w-5" />
                            </div>
                            <div className="leading-tight">
                                <p className="text-sm font-semibold text-white/90">Pick delivery location</p>
                                <p className="text-xs text-white/55">
                                    Click on the map to set the marker {picked ? "(selected)" : ""}.
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={onUseMyLocation}
                            disabled={!canUseMyLocation}
                            className={cx(
                                "inline-flex items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-xs font-semibold",
                                "border-white/10 bg-white/[0.06] text-white/85 hover:bg-white/[0.10]",
                                "transition motion-reduce:transition-none",
                                !canUseMyLocation && "cursor-not-allowed opacity-50 hover:bg-white/[0.06]"
                            )}
                            title={
                                geolocationStatus === "denied"
                                    ? "Location permission denied in browser."
                                    : geolocationStatus === "unavailable"
                                        ? "Geolocation not supported."
                                        : geolocationStatus === "locating"
                                            ? "Getting your location..."
                                            : !canUseMyLocation
                                                ? "Location not available."
                                                : "Use my current location"
                            }
                        >
                            {geolocationStatus === "locating" ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    Locating…
                                </>
                            ) : (
                                <>
                                    <Sparkles className="h-4 w-4" />
                                    Use my location
                                </>
                            )}
                        </button>
                    </div>

                    <div className="h-[300px] w-full">
                        <MapContainer center={[center.lat, center.lng]} zoom={13} scrollWheelZoom className="h-full w-full">
                            <TileLayer
                                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                            />

                            <Recenter center={center} />
                            <ClickToSet onPick={onPick} />

                            {current ? (
                                <Marker icon={CurrentIcon as any} position={[current.lat, current.lng]}>
                                    <Popup>My location</Popup>
                                </Marker>
                            ) : null}

                            {picked ? (
                                <Marker icon={DefaultIcon as any} position={[picked.lat, picked.lng]}>
                                    <Popup>Delivery location</Popup>
                                </Marker>
                            ) : null}
                        </MapContainer>
                    </div>

                    <div className="border-t border-white/10 px-5 py-4 text-xs text-white/55">
                        {picked ? (
                            <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Selected:{" "}
                    <span className="font-medium text-white/80">
                    {picked.lat.toFixed(6)}, {picked.lng.toFixed(6)}
                  </span>
                </span>
                                <button
                                    type="button"
                                    className={cx(
                                        "rounded-2xl border px-3 py-2 text-xs font-semibold",
                                        "border-white/10 bg-white/[0.06] text-white/85 hover:bg-white/[0.10]",
                                        "transition motion-reduce:transition-none"
                                    )}
                                    onClick={() => onPick(center)}
                                >
                                    Reset marker
                                </button>
                            </div>
                        ) : (
                            <span>Tip: Choose the closest point to your entrance/gate for accurate delivery.</span>
                        )}
                    </div>
                </GlassCard>
            );
        };

        return DeliveryMapInner;
    },
    { ssr: false }
);

/* ---------------- Page ---------------- */

export default function CustomerCheckoutPage() {
    const router = useRouter();

    const [uid, setUid] = React.useState<string | null>(null);
    const [cart, setCart] = React.useState<CartItem[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [submitting, setSubmitting] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);

    const [address, setAddress] = React.useState("");
    const [addressError, setAddressError] = React.useState<string | null>(null);

    // Map state
    const [currentLoc, setCurrentLoc] = React.useState<LatLng | null>(null);
    const [pickedLoc, setPickedLoc] = React.useState<LatLng | null>(null);
    const [mapCenter, setMapCenter] = React.useState<LatLng>({ lat: 6.9271, lng: 79.8612 }); // Colombo default
    const [geoStatus, setGeoStatus] = React.useState<GeoStatus>("idle");

    const DEFAULT_RDC_ID = "west";

    React.useEffect(() => {
        // ✅ FIX: auth can be null in your setup, guard it
        if (!auth) {
            setUid(null);
            return;
        }

        const unsub = onAuthStateChanged(auth, (u) => setUid(u?.uid ?? null));
        return () => unsub();
    }, []);

    React.useEffect(() => {
        setCart(readCart());
        setLoading(false);
    }, []);

    React.useEffect(() => {
        if (typeof window === "undefined") return;
        if (!navigator.geolocation) {
            setGeoStatus("unavailable");
            return;
        }

        setGeoStatus("locating");
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                setCurrentLoc(p);
                setMapCenter(p);
                setGeoStatus("ready");
            },
            (err) => {
                if (err?.code === 1) setGeoStatus("denied");
                else setGeoStatus("error");
            },
            { enableHighAccuracy: true, timeout: 12000, maximumAge: 10_000 }
        );
    }, []);

    const total = cart.reduce((sum, item) => sum + Number(item.unitPrice) * Number(item.qty), 0);
    const itemCount = cart.reduce((sum, it) => sum + (Number(it.qty) || 0), 0);

    const handlePlaceOrder = async () => {
        if (submitting) return;

        setError(null);
        setAddressError(null);

        if (!uid) {
            setError("You must be logged in.");
            toast.error("Please sign in again.");
            return;
        }

        if (!cart.length) {
            setError("Your cart is empty.");
            toast.message("Your cart is empty");
            return;
        }

        if (!address.trim()) {
            setAddressError("Delivery address is required.");
            toast.error("Delivery address is required.");
            return;
        }

        setSubmitting(true);
        try {
            const items: OrderItem[] = cart.map((c) => ({
                productId: c.productId,
                name: c.name,
                unitPrice: c.unitPrice,
                qty: c.qty,
            }));

            const order = await createOrder({
                customerId: uid,
                rdcId: DEFAULT_RDC_ID,
                items,
                deliveryAddress: address.trim(),
                deliveryLocation: pickedLoc ?? null,
            } as any);

            clearCart();
            toast.success("Order created", { description: "Redirecting to payment…" });
            router.replace(`/customer/payment/${order.id}`);
        } catch (e: any) {
            setError(e?.message ?? "Failed to create order.");
            toast.error("Failed to create order");
        } finally {
            setSubmitting(false);
        }
    };

    const canSubmit = !!cart.length && !!address.trim() && !submitting;

    return (
        <ProtectedRoute allowRoles={["customer"]}>
            <motion.div initial="hidden" animate="show" variants={stagger} className="mx-auto w-full max-w-5xl">
                {/* Top bar */}
                <motion.div variants={fadeUp} className="mb-6">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2">
                            <Link
                                href="/customer/cart"
                                className={cx(
                                    "inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold",
                                    "border-white/10 bg-white/[0.06] text-white/90 hover:bg-white/[0.10]",
                                    "transition motion-reduce:transition-none"
                                )}
                            >
                                <ArrowLeft className="h-4 w-4" />
                                Back to cart
                            </Link>

                            <div className="hidden sm:flex items-center gap-2">
                                <StepPill icon={<ShoppingCart className="h-3.5 w-3.5" />} label="Cart" done />
                                <StepPill icon={<Truck className="h-3.5 w-3.5" />} label="Delivery" active />
                                <StepPill icon={<CreditCard className="h-3.5 w-3.5" />} label="Payment" />
                            </div>
                        </div>

                        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs text-white/70">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Encrypted & secure
                        </div>
                    </div>
                </motion.div>

                {/* Header */}
                <motion.div variants={fadeUp}>
                    <GlassCard className="p-6 sm:p-7">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                            <div className="space-y-2">
                                <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs text-white/70">
                                    <Package className="h-3.5 w-3.5" />
                                    Customer • Checkout
                                </div>

                                <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">Checkout</h1>
                                <p className="text-sm text-white/60">Review your order and provide delivery details.</p>
                            </div>

                            <div className="flex items-center gap-2">
                                <div className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-semibold text-white/80">
                                    {itemCount} {pluralize(itemCount, "item")}
                                </div>
                                <div className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-semibold text-white/80">
                                    Total: {formatMoney(total)}
                                </div>
                            </div>
                        </div>
                    </GlassCard>
                </motion.div>

                {error ? <ErrorBanner message={error} /> : null}

                {loading ? (
                    <div className="mt-6 space-y-4">
                        <SkeletonBlock />
                        <SkeletonBlock />
                    </div>
                ) : cart.length === 0 ? (
                    <motion.div variants={fadeUp} className="mt-6">
                        <GlassCard className="p-10 text-center">
                            <div className="mx-auto grid h-14 w-14 place-items-center rounded-3xl border border-white/10 bg-white/[0.06] text-white/85">
                                <ShoppingCart className="h-6 w-6" />
                            </div>
                            <p className="mt-4 font-semibold text-white/90">Your cart is empty.</p>
                            <p className="mt-2 text-sm text-white/60">Add products before proceeding to checkout.</p>
                            <Link
                                href="/customer/products"
                                className={cx(
                                    "mt-6 inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold",
                                    "border-white/10 bg-white/[0.06] text-white/90 hover:bg-white/[0.10]",
                                    "transition motion-reduce:transition-none"
                                )}
                            >
                                Browse products <ChevronRight className="h-4 w-4" />
                            </Link>
                        </GlassCard>
                    </motion.div>
                ) : (
                    <div className="mt-6 grid gap-6 lg:grid-cols-5">
                        {/* Left: Delivery */}
                        <div className="space-y-6 lg:col-span-3">
                            <motion.div variants={fadeUp}>
                                <GlassCard className="p-6">
                                    <div className="flex items-center gap-3">
                                        <div className="grid h-11 w-11 place-items-center rounded-3xl border border-white/10 bg-white/[0.06] text-white/85">
                                            <MapPin className="h-5 w-5" />
                                        </div>
                                        <div>
                                            <h2 className="text-base font-semibold text-white/90">Delivery Address</h2>
                                            <p className="mt-1 text-sm text-white/55">
                                                Add a clear address and (optional) pin for accuracy.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="mt-4">
                                        <label className="block text-xs font-medium text-white/70">Full address</label>
                                        <textarea
                                            value={address}
                                            onChange={(e) => setAddress(e.target.value)}
                                            rows={4}
                                            placeholder="Enter your full delivery address… (include landmarks)"
                                            className={cx(
                                                "mt-2 w-full rounded-2xl border bg-white/[0.05] px-4 py-3 text-sm text-white/90",
                                                "border-white/10 placeholder:text-white/35",
                                                "outline-none transition-colors motion-reduce:transition-none",
                                                "focus:border-white/20 focus:bg-white/[0.08]",
                                                addressError && "border-red-500/40"
                                            )}
                                        />
                                        <AnimatePresence>
                                            {addressError ? (
                                                <motion.p
                                                    initial={{ opacity: 0, y: 6 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    exit={{ opacity: 0, y: 6 }}
                                                    className="mt-2 text-xs text-red-300"
                                                >
                                                    {addressError}
                                                </motion.p>
                                            ) : null}
                                        </AnimatePresence>
                                        <p className="mt-2 text-xs text-white/45">
                                            Tip: Include gate color / floor / closest landmark for faster delivery.
                                        </p>
                                    </div>
                                </GlassCard>
                            </motion.div>

                            <motion.div variants={fadeUp}>
                                <DeliveryMap
                                    center={mapCenter}
                                    picked={pickedLoc}
                                    current={currentLoc}
                                    geolocationStatus={geoStatus}
                                    onPick={(p) => setPickedLoc(p)}
                                    onUseMyLocation={() => {
                                        if (!currentLoc) return;
                                        setMapCenter(currentLoc);
                                        setPickedLoc(currentLoc);
                                        toast.message("Location set", { description: "Using your current location." });
                                    }}
                                />
                            </motion.div>
                        </div>

                        {/* Right: Summary */}
                        <div className="lg:col-span-2">
                            <motion.div variants={fadeUp} className="lg:sticky lg:top-4">
                                <GlassCard className="p-6">
                                    <div className="flex items-center justify-between gap-3">
                                        <div>
                                            <h2 className="text-base font-semibold text-white/90">Order Summary</h2>
                                            <p className="mt-1 text-sm text-white/55">
                                                {itemCount} {pluralize(itemCount, "item")}
                                            </p>
                                        </div>
                                        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-semibold text-white/80">
                                            <ShieldCheck className="h-3.5 w-3.5" />
                                            Verified
                                        </div>
                                    </div>

                                    <div className="mt-5 divide-y divide-white/10">
                                        {cart.map((item) => (
                                            <div key={item.productId} className="flex items-start justify-between gap-4 py-3">
                                                <div className="min-w-0">
                                                    <p className="truncate text-sm font-semibold text-white/90">{item.name}</p>
                                                    <p className="mt-1 text-xs text-white/55">
                                                        Qty {item.qty} • Unit {formatMoney(item.unitPrice)}
                                                    </p>
                                                </div>
                                                <p className="text-sm font-semibold text-white/95">
                                                    {formatMoney(item.unitPrice * item.qty)}
                                                </p>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="mt-5 space-y-3 text-sm">
                                        <div className="flex items-center justify-between">
                                            <span className="text-white/60">Subtotal</span>
                                            <span className="font-medium text-white/90">{formatMoney(total)}</span>
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <span className="text-white/50">Delivery</span>
                                            <span className="text-white/50">Calculated at payment</span>
                                        </div>
                                        <div className="h-px bg-white/10" />
                                        <div className="flex items-center justify-between">
                                            <span className="text-white/90">Total</span>
                                            <span className="text-base font-semibold text-white">{formatMoney(total)}</span>
                                        </div>
                                    </div>

                                    <motion.button
                                        type="button"
                                        whileTap={{ scale: 0.985 }}
                                        onClick={handlePlaceOrder}
                                        disabled={!canSubmit}
                                        className={cx(
                                            "mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold",
                                            "bg-cyan-500/90 text-slate-950 hover:bg-cyan-400",
                                            "border border-white/10 shadow-[0_12px_30px_-18px_rgba(34,211,238,0.9)]",
                                            "transition motion-reduce:transition-none",
                                            (!canSubmit || submitting) && "cursor-not-allowed opacity-60 hover:bg-cyan-500/90"
                                        )}
                                    >
                                        {submitting ? (
                                            <>
                                                <Loader2 className="h-4 w-4 animate-spin" />
                                                Placing order…
                                            </>
                                        ) : (
                                            <>
                                                Place Order <ChevronRight className="h-4 w-4" />
                                            </>
                                        )}
                                    </motion.button>

                                    <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.05] p-4 text-xs text-white/55">
                                        <div className="flex items-start gap-2">
                                            <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-200" />
                                            <p>
                                                After placing the order, you’ll be redirected to payment. Your cart will be cleared automatically.
                                            </p>
                                        </div>
                                    </div>

                                    <p className="mt-3 text-xs text-white/45">
                                        By continuing, you agree to our delivery and order policies.
                                    </p>
                                </GlassCard>
                            </motion.div>
                        </div>
                    </div>
                )}
            </motion.div>
        </ProtectedRoute>
    );
}