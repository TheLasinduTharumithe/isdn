// src/app/rdc/transfers/page.tsx
"use client";

import * as React from "react";
import { onAuthStateChanged } from "firebase/auth";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
    ArrowLeftRight,
    RefreshCw,
    ShieldCheck,
    Sparkles,
    AlertTriangle,
    Info,
    CheckCircle2,
    X,
    Hash,
    Package,
    Warehouse,
    Send,
    CircleDashed,
} from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";

import { auth } from "@/lib/firebase";
import { getUserDoc } from "@/services/users.service";
import { decreaseInventoryQtyAtomic, upsertInventoryQty } from "@/services/inventory.service";

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function normalizeText(v: string) {
    return v.replace(/\s+/g, " ");
}

function normalizeQtyInput(v: string) {
    if (v === "") return "";
    const cleaned = v.replace(/[^\d.]/g, "");
    const parts = cleaned.split(".");
    if (parts.length <= 1) return cleaned;
    return `${parts[0]}.${parts.slice(1).join("")}`;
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
            <div aria-hidden className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-3xl" />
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

export default function RdcTransfersPage() {
    const reduce = useReducedMotion();

    const [uid, setUid] = React.useState<string | null>(null);
    const [sourceRdcId, setSourceRdcId] = React.useState<string | null>(null);

    const [productId, setProductId] = React.useState("");
    const [qty, setQty] = React.useState<string>("");
    const [targetRdcId, setTargetRdcId] = React.useState("");

    const [loadingUser, setLoadingUser] = React.useState(true);
    const [submitting, setSubmitting] = React.useState(false);

    const [error, setError] = React.useState<string | null>(null);
    const [success, setSuccess] = React.useState<string | null>(null);

    React.useEffect(() => {
        if (!auth) {
            setUid(null);
            setSourceRdcId(null);
            setLoadingUser(false);
            return;
        }

        const unsub = onAuthStateChanged(auth, async (u) => {
            setUid(u?.uid ?? null);

            if (!u) {
                setSourceRdcId(null);
                setLoadingUser(false);
                return;
            }

            try {
                const user = await getUserDoc(u.uid);
                setSourceRdcId(user?.rdcId ?? null);
            } catch (err) {
                console.error("Failed to load user:", err);
                setSourceRdcId(null);
            } finally {
                setLoadingUser(false);
            }
        });

        return () => unsub();
    }, []);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setSuccess(null);

        if (!sourceRdcId) {
            setError("Your account has no source RDC ID.");
            return;
        }

        const pid = normalizeText(productId).trim();
        if (!pid) {
            setError("Please enter productId.");
            return;
        }

        const qtyNum = Number(qty);
        if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
            setError("Qty must be a valid positive number.");
            return;
        }

        const target = normalizeText(targetRdcId).trim();
        if (!target) {
            setError("Please enter targetRdcId.");
            return;
        }

        if (target === sourceRdcId) {
            setError("Target RDC cannot be the same as source RDC.");
            return;
        }

        setSubmitting(true);
        try {
            // 1️⃣ Decrease from source RDC (atomic transaction)
            await decreaseInventoryQtyAtomic(sourceRdcId, pid, qtyNum);

            // 2️⃣ Increase (upsert) in target RDC
            await upsertInventoryQty(target, pid, qtyNum);

            setSuccess(`Transferred ${qtyNum} of ${pid} from ${sourceRdcId} to ${target}.`);

            setProductId("");
            setQty("");
            setTargetRdcId("");
        } catch (e: any) {
            setError(e?.message ?? "Transfer failed.");
        } finally {
            setSubmitting(false);
        }
    };

    const missingRdcId = !sourceRdcId && !loadingUser;

    const surface =
        "relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06] shadow-[0_18px_60px_-30px_rgba(0,0,0,0.7)] backdrop-blur-xl";

    const headerAnim = reduce
        ? {}
        : {
            initial: { opacity: 0, y: 10 },
            animate: { opacity: 1, y: 0 },
            transition: { duration: 0.35 },
        };

    const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        const el = e.currentTarget;
        const r = el.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width) * 100;
        const y = ((e.clientY - r.top) / r.height) * 100;
        el.style.setProperty("--x", `${x}%`);
        el.style.setProperty("--y", `${y}%`);
    };

    return (
        <ProtectedRoute allowRoles={["rdc"]}>
            <div onPointerMove={onPointerMove} className="relative space-y-6 text-white">
                {/* Background */}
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
                            RDC • Transfers
                            <span className="ml-1 inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-white/70">
                <Sparkles className="h-3.5 w-3.5" />
                Premium UI
              </span>
                        </div>

                        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                            Inventory Transfers
                        </h1>
                        <p className="mt-1 text-sm text-white/70">
                            Transfer stock from your RDC to another RDC with an atomic decrease + upsert increase.
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        <div className="hidden items-center gap-2 sm:flex">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/70">
                <ArrowLeftRight className="h-4 w-4 text-white/70" />
                Secure movement
              </span>
                        </div>
                    </div>
                </motion.div>

                {/* Loading / Missing RDC */}
                {loadingUser ? (
                    <div className={cx(surface, "p-5")}>
                        <div className="flex items-center gap-2 text-sm text-white/70">
                            <RefreshCw className="h-4 w-4 animate-spin" />
                            Loading user…
                        </div>
                    </div>
                ) : null}

                {missingRdcId ? (
                    <Callout
                        tone="warn"
                        title="RDC ID missing"
                        message={`Your account has no rdcId. Please set it in Firestore (users/${uid ?? "{uid}"}).`}
                    />
                ) : null}

                <AnimatePresence>
                    {error ? (
                        <Callout
                            tone="error"
                            title="Transfer failed"
                            message={error}
                            onClose={() => setError(null)}
                        />
                    ) : null}
                </AnimatePresence>

                <AnimatePresence>
                    {success ? (
                        <Callout
                            tone="success"
                            title="Transfer completed"
                            message={success}
                            onClose={() => setSuccess(null)}
                        />
                    ) : null}
                </AnimatePresence>

                {/* Main */}
                <div className="grid gap-4 lg:grid-cols-12">
                    {/* Form */}
                    <div className="lg:col-span-7">
                        <div className={cx(surface, "p-5")}>
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                                        <ArrowLeftRight className="h-4 w-4 text-white/80" />
                                        Transfer Form
                                    </h2>
                                    <p className="mt-1 text-xs text-white/70">
                                        Enter item details and destination RDC, then submit.
                                    </p>
                                </div>

                                <span className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/70 sm:inline-flex">
                  <Hash className="h-4 w-4" />
                  Source: <span className="font-semibold text-white">{sourceRdcId ?? "—"}</span>
                </span>
                            </div>

                            <form onSubmit={submit} className="mt-5 space-y-4">
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <div className="space-y-1 sm:col-span-2">
                                        <label className="text-sm font-medium text-white/85">Source RDC</label>
                                        <div className="relative">
                                            <Warehouse className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
                                            <input
                                                className="h-10 w-full rounded-2xl border border-white/10 bg-white/5 pl-10 pr-3 text-sm text-white shadow-sm outline-none"
                                                value={sourceRdcId ?? ""}
                                                disabled
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-1">
                                        <label className="text-sm font-medium text-white/85">Product ID</label>
                                        <div className="relative">
                                            <Package className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
                                            <input
                                                className="h-10 w-full rounded-2xl border border-white/10 bg-white/5 pl-10 pr-3 text-sm text-white shadow-sm outline-none transition placeholder:text-white/35 focus:border-white/20 focus:ring-2 focus:ring-white/10"
                                                value={productId}
                                                onChange={(e) => setProductId(e.target.value)}
                                                placeholder="e.g., MIL400"
                                                disabled={!sourceRdcId || submitting}
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-1">
                                        <label className="text-sm font-medium text-white/85">Quantity</label>
                                        <div className="relative">
                                            <Hash className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
                                            <input
                                                inputMode="numeric"
                                                className="h-10 w-full rounded-2xl border border-white/10 bg-white/5 pl-10 pr-3 text-sm text-white shadow-sm outline-none transition placeholder:text-white/35 focus:border-white/20 focus:ring-2 focus:ring-white/10"
                                                value={qty}
                                                onChange={(e) => setQty(normalizeQtyInput(e.target.value))}
                                                placeholder="e.g., 50"
                                                disabled={!sourceRdcId || submitting}
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-1 sm:col-span-2">
                                        <label className="text-sm font-medium text-white/85">Target RDC ID</label>
                                        <div className="relative">
                                            <Send className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
                                            <input
                                                className="h-10 w-full rounded-2xl border border-white/10 bg-white/5 pl-10 pr-3 text-sm text-white shadow-sm outline-none transition placeholder:text-white/35 focus:border-white/20 focus:ring-2 focus:ring-white/10"
                                                value={targetRdcId}
                                                onChange={(e) => setTargetRdcId(e.target.value)}
                                                placeholder="e.g., south"
                                                disabled={!sourceRdcId || submitting}
                                            />
                                        </div>
                                        <div className="text-xs text-white/55">
                                            Target cannot be the same as source RDC.
                                        </div>
                                    </div>
                                </div>

                                <motion.button
                                    whileTap={{ scale: 0.98 }}
                                    type="submit"
                                    disabled={submitting || !sourceRdcId}
                                    className={cx(
                                        "inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-2 text-sm font-semibold shadow-sm",
                                        "transition motion-reduce:transition-none",
                                        submitting || !sourceRdcId
                                            ? "cursor-not-allowed border border-white/10 bg-white/5 text-white/40"
                                            : "border border-white/10 bg-white text-black hover:bg-white/90 focus:outline-none focus:ring-2 focus:ring-white/20"
                                    )}
                                >
                                    {submitting ? (
                                        <>
                                            <CircleDashed className="h-4 w-4 animate-spin" />
                                            Transferring…
                                        </>
                                    ) : (
                                        <>
                                            <ArrowLeftRight className="h-4 w-4" />
                                            Transfer Stock
                                        </>
                                    )}
                                </motion.button>
                            </form>
                        </div>
                    </div>

                    {/* Explanation / Safety */}
                    <div className="lg:col-span-5">
                        <div className={cx(surface, "p-5")}>
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                                        <Sparkles className="h-4 w-4 text-white/80" />
                                        What this does
                                    </h2>
                                    <p className="mt-1 text-xs text-white/70">
                                        Clear and safe inventory movement steps.
                                    </p>
                                </div>
                            </div>

                            <div className="mt-4 space-y-3">
                                <div className="rounded-3xl border border-white/10 bg-black/20 p-4 text-sm text-white/80">
                                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                                        <ShieldCheck className="h-4 w-4" />
                                        Atomic decrease (source)
                                    </div>
                                    <p className="mt-2 text-sm text-white/75">
                                        Decreases stock from your RDC using a transaction, so it won’t go below zero.
                                    </p>
                                </div>

                                <div className="rounded-3xl border border-white/10 bg-black/20 p-4 text-sm text-white/80">
                                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                                        <Warehouse className="h-4 w-4" />
                                        Upsert increase (target)
                                    </div>
                                    <p className="mt-2 text-sm text-white/75">
                                        Adds qty to the target RDC (creates the doc if it doesn’t exist).
                                    </p>
                                </div>

                                <div className="rounded-3xl border border-white/10 bg-white/[0.05] p-4 text-xs text-white/70">
                                    <div className="font-semibold text-white">Doc ID format</div>
                                    <div className="mt-1 font-mono text-white/80">{`{rdcId}_{productId}`}</div>
                                    <div className="mt-2 text-white/60">
                                        Example: <span className="font-mono text-white/80">{(sourceRdcId ?? "west") + "_MIL400"}</span>
                                    </div>
                                </div>

                                <div className="rounded-3xl border border-amber-200/25 bg-amber-500/10 p-4 text-xs text-amber-50">
                                    <div className="flex items-center gap-2 font-semibold">
                                        <AlertTriangle className="h-4 w-4" />
                                        Common failure
                                    </div>
                                    <div className="mt-2 text-amber-100/90">
                                        “Insufficient stock” means the source RDC does not have enough qty for this productId.
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <style jsx>{`
          @media (prefers-reduced-motion: reduce) {
            :global(*) {
              scroll-behavior: auto !important;
            }
          }
        `}</style>
            </div>
        </ProtectedRoute>
    );
}