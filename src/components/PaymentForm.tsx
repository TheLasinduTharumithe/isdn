// src/components/PaymentForm.tsx
"use client";

import * as React from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { motion, useReducedMotion, AnimatePresence } from "framer-motion";
import {
    Wallet,
    CreditCard,
    Banknote,
    Landmark,
    ShieldCheck,
    Lock,
    Sparkles,
    AlertTriangle,
    CheckCircle2,
    Loader2,
    Hash,
} from "lucide-react";

export type PayMethod = "CARD" | "CASH" | "BANK_TRANSFER";

type Props = {
    orderId: string;
    amount: number;

    // ✅ page passes this
    method: PayMethod;

    // ✅ page passes these
    disabled?: boolean;
    submitting?: boolean;

    // ✅ callbacks (page uses these)
    onSuccess?: () => void | Promise<void>;
    onSubmit?: () => void | Promise<void>;
    onError?: (msg: string) => void;

    // optional: allow hiding UI if you want
    compact?: boolean;
};

function formatMoney(value: number) {
    return `LKR ${Number(value || 0).toFixed(2)}`;
}

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function methodLabel(m: PayMethod) {
    if (m === "CARD") return "Credit / Debit Card";
    if (m === "CASH") return "Cash on Delivery";
    return "Bank Transfer";
}

function methodMeta(m: PayMethod) {
    if (m === "CARD") {
        return {
            Icon: CreditCard,
            hint: "Secure card processing (demo).",
            pill: "bg-cyan-500/10 text-cyan-200 ring-cyan-400/20",
            glow: "from-cyan-500/14 via-cyan-400/7 to-transparent",
        };
    }
    if (m === "CASH") {
        return {
            Icon: Banknote,
            hint: "Pay when the delivery arrives.",
            pill: "bg-emerald-500/10 text-emerald-200 ring-emerald-400/20",
            glow: "from-emerald-500/14 via-emerald-400/7 to-transparent",
        };
    }
    return {
        Icon: Landmark,
        hint: "Transfer via bank (demo confirmation).",
        pill: "bg-amber-500/10 text-amber-200 ring-amber-400/20",
        glow: "from-amber-500/14 via-amber-400/7 to-transparent",
    };
}

export default function PaymentForm({
                                        orderId,
                                        amount,
                                        method,
                                        disabled = false,
                                        submitting = false,
                                        onSubmit,
                                        onSuccess,
                                        onError,
                                        compact = false,
                                    }: Props) {
    const reduceMotion = useReducedMotion();

    const [uid, setUid] = React.useState<string | null>(null);
    const [localErr, setLocalErr] = React.useState<string | null>(null);
    const [okFlash, setOkFlash] = React.useState(false);

    React.useEffect(() => {
        const unsub = onAuthStateChanged(auth, (u) => setUid(u?.uid ?? null));
        return () => unsub();
    }, []);

    // Keep latest callbacks without re-render loops
    const onSubmitRef = React.useRef(onSubmit);
    const onSuccessRef = React.useRef(onSuccess);
    const onErrorRef = React.useRef(onError);

    React.useEffect(() => {
        onSubmitRef.current = onSubmit;
        onSuccessRef.current = onSuccess;
        onErrorRef.current = onError;
    }, [onSubmit, onSuccess, onError]);

    const { Icon: MethodIcon, hint, pill, glow } = React.useMemo(
        () => methodMeta(method),
        [method]
    );

    const isBusy = disabled || submitting;

    const handleConfirm = async () => {
        setLocalErr(null);
        setOkFlash(false);

        if (isBusy) return;

        if (!uid) {
            const msg = "You must be logged in.";
            setLocalErr(msg);
            onErrorRef.current?.(msg);
            return;
        }
        if (!orderId?.trim()) {
            const msg = "Missing order id.";
            setLocalErr(msg);
            onErrorRef.current?.(msg);
            return;
        }
        if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
            const msg = "Invalid amount.";
            setLocalErr(msg);
            onErrorRef.current?.(msg);
            return;
        }

        try {
            // ✅ IMPORTANT:
            // Do NOT do createPayment() here because your page already does it in onPay().
            // This component simply triggers the page handler.
            await onSubmitRef.current?.();
            await onSuccessRef.current?.();

            if (!reduceMotion) {
                setOkFlash(true);
                window.setTimeout(() => setOkFlash(false), 1100);
            }
        } catch (e: any) {
            const msg = String(e?.message ?? "Payment failed.");
            setLocalErr(msg);
            onErrorRef.current?.(msg);
        }
    };

    const baseShell = cx(
        "relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06] backdrop-blur-xl",
        "shadow-[0_22px_90px_-52px_rgba(0,0,0,0.85)]",
        "text-white"
    );

    const Header = (
        <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
        <span
            className={cx(
                "inline-flex h-11 w-11 items-center justify-center rounded-2xl",
                "bg-white/10 ring-1 ring-white/15",
                "shadow-[inset_0_1px_0_rgba(255,255,255,0.10)]"
            )}
        >
          <Wallet className="h-5 w-5 text-white/80" />
        </span>

                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-semibold tracking-tight text-white">
                            Payment
                        </h2>
                        <span
                            className={cx(
                                "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1",
                                pill
                            )}
                        >
              <MethodIcon className="h-3.5 w-3.5" />
                            {methodLabel(method)}
            </span>
                    </div>

                    <div className="mt-1 flex items-center gap-2 text-xs text-white/60">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>{hint}</span>
                    </div>
                </div>
            </div>

            <span
                className={cx(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1",
                    uid ? "bg-emerald-500/10 text-emerald-200 ring-emerald-400/20" : "bg-rose-500/10 text-rose-200 ring-rose-400/20"
                )}
                title={uid ? "Authenticated" : "Not logged in"}
            >
        {uid ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                {uid ? "Signed in" : "Login required"}
      </span>
        </div>
    );

    const SummaryPanel = (
        <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4">
            <div className="flex items-center justify-between text-sm">
                <span className="text-white/60">Amount</span>
                <span className="font-semibold text-white/90">{formatMoney(amount)}</span>
            </div>

            <div className="mt-2 flex items-center justify-between text-sm">
        <span className="text-white/60 inline-flex items-center gap-2">
          <Hash className="h-4 w-4 text-white/50" />
          Order
        </span>
                <span className="max-w-[60%] truncate font-mono text-xs text-white/70">
          {orderId}
        </span>
            </div>

            <div className="mt-3 flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-white/65">
                <Sparkles className="h-4 w-4 text-white/55" />
                <span>
          This component only triggers your page handler (no Firestore write here).
        </span>
            </div>
        </div>
    );

    const ErrorBanner = (
        <AnimatePresence>
            {localErr ? (
                <motion.div
                    initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                    animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                    exit={reduceMotion ? undefined : { opacity: 0, y: 8 }}
                    className="mt-4 rounded-2xl border border-rose-300/20 bg-rose-500/10 p-3 text-sm text-rose-100"
                >
                    <div className="flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 h-4 w-4 text-rose-200" />
                        <div className="min-w-0">
                            <div className="font-semibold text-rose-100">Payment error</div>
                            <div className="mt-0.5 text-rose-100/90">{localErr}</div>
                        </div>
                    </div>
                </motion.div>
            ) : null}
        </AnimatePresence>
    );

    const ConfirmButton = (
        <motion.button
            type="button"
            onClick={handleConfirm}
            disabled={isBusy}
            whileHover={reduceMotion || isBusy ? undefined : { y: -1 }}
            whileTap={reduceMotion || isBusy ? undefined : { scale: 0.99 }}
            className={cx(
                "mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold",
                compact ? "bg-white text-black hover:bg-white/90" : "bg-cyan-500/90 text-slate-950 hover:bg-cyan-400",
                !compact &&
                "border border-white/10 shadow-[0_12px_30px_-18px_rgba(34,211,238,0.9)]",
                "transition motion-reduce:transition-none",
                isBusy && "cursor-not-allowed opacity-60 hover:bg-cyan-500/90"
            )}
        >
            {submitting ? (
                <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Processing...
                </>
            ) : compact ? (
                <>
                    <ShieldCheck className="h-4 w-4" />
                    Confirm payment
                </>
            ) : (
                <>
                    <ShieldCheck className="h-4 w-4" />
                    Pay now
                </>
            )}
        </motion.button>
    );

    // ✅ Compact version: “info + confirm” panel (matches premium pages)
    if (compact) {
        return (
            <motion.div
                initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: "easeOut" }}
                className={cx(baseShell, "p-4")}
            >
                {/* Glow */}
                <div
                    aria-hidden
                    className={cx(
                        "pointer-events-none absolute -inset-10 opacity-90",
                        "bg-gradient-to-br",
                        glow
                    )}
                />
                {/* Grid */}
                <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 opacity-[0.06]"
                    style={{
                        backgroundImage:
                            "linear-gradient(to right, rgba(255,255,255,.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,.35) 1px, transparent 1px)",
                        backgroundSize: "22px 22px",
                    }}
                />

                <div className="relative">
                    {Header}

                    <div className="mt-4 space-y-2 text-sm text-white/80">
                        <div className="flex items-center justify-between">
                            <span className="text-white/60">Method</span>
                            <span className="font-semibold text-white/90">{methodLabel(method)}</span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-white/60">Amount</span>
                            <span className="font-semibold text-white/90">{formatMoney(amount)}</span>
                        </div>
                    </div>

                    {ErrorBanner}
                    {ConfirmButton}

                    <AnimatePresence>
                        {okFlash ? (
                            <motion.div
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: 8 }}
                                className="mt-3 rounded-2xl border border-emerald-300/20 bg-emerald-500/10 p-3 text-xs text-emerald-100"
                            >
                                <div className="flex items-center gap-2">
                                    <CheckCircle2 className="h-4 w-4 text-emerald-200" />
                                    <span>Payment action completed.</span>
                                </div>
                            </motion.div>
                        ) : null}
                    </AnimatePresence>
                </div>
            </motion.div>
        );
    }

    // ✅ Default “standalone” UI (safe to use elsewhere)
    return (
        <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
            className={cx(baseShell, "p-5")}
        >
            {/* Glow */}
            <div
                aria-hidden
                className={cx(
                    "pointer-events-none absolute -inset-10 opacity-90",
                    "bg-gradient-to-br",
                    glow
                )}
            />
            {/* Grid */}
            <div
                aria-hidden
                className="pointer-events-none absolute inset-0 opacity-[0.06]"
                style={{
                    backgroundImage:
                        "linear-gradient(to right, rgba(255,255,255,.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,.35) 1px, transparent 1px)",
                    backgroundSize: "22px 22px",
                }}
            />

            <div className="relative">
                {Header}
                {SummaryPanel}
                {ErrorBanner}

                {/* CTA row */}
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                        <div className="flex items-center gap-2 text-sm font-semibold text-white/85">
                            <Lock className="h-4 w-4 text-white/70" />
                            Security
                        </div>
                        <p className="mt-2 text-xs text-white/60">
                            Reduced-motion supported. Button is disabled while submitting or when the
                            page marks it as disabled.
                        </p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                        <div className="flex items-center gap-2 text-sm font-semibold text-white/85">
                            <Wallet className="h-4 w-4 text-white/70" />
                            Summary
                        </div>
                        <div className="mt-2 flex items-center justify-between text-xs text-white/60">
                            <span>Payable</span>
                            <span className="font-semibold text-white/90">{formatMoney(amount)}</span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-xs text-white/60">
                            <span>Method</span>
                            <span className="font-semibold text-white/85">{method}</span>
                        </div>
                    </div>
                </div>

                {ConfirmButton}

                <div className="mt-3 flex items-center gap-2 text-xs text-white/45">
                    <Sparkles className="h-4 w-4 text-white/40" />
                    <span>ISDN • Payments module (UI-only trigger)</span>
                </div>
            </div>
        </motion.div>
    );
}