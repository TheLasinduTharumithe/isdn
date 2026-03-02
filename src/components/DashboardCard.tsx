// src/components/DashboardCard.tsx
"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
    ArrowUpRight,
    Info,
    Sparkles,
    TrendingUp,
    ShieldCheck,
    Activity,
} from "lucide-react";

type Tone = "default" | "success" | "warning" | "danger" | "info";

type Props = {
    title: string;
    value: string | number;
    subtitle?: string;

    /** Optional: show an icon next to the title */
    icon?: "sparkles" | "trend" | "shield" | "activity" | "info";

    /** Optional: changes accent glow */
    tone?: Tone;

    /** Optional: small badge text */
    badge?: string;

    /** Optional: show a subtle “view” affordance */
    showChevron?: boolean;

    /** Optional: click action */
    onClick?: () => void;

    className?: string;
};

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function getToneClasses(tone: Tone) {
    switch (tone) {
        case "success":
            return {
                ring: "ring-emerald-500/15",
                glow: "from-emerald-500/10 via-emerald-400/5 to-transparent",
                badge: "bg-emerald-500/10 text-emerald-200 ring-emerald-400/20",
                icon: "text-emerald-200",
            };
        case "warning":
            return {
                ring: "ring-amber-500/15",
                glow: "from-amber-500/10 via-amber-400/5 to-transparent",
                badge: "bg-amber-500/10 text-amber-200 ring-amber-400/20",
                icon: "text-amber-200",
            };
        case "danger":
            return {
                ring: "ring-rose-500/15",
                glow: "from-rose-500/10 via-rose-400/5 to-transparent",
                badge: "bg-rose-500/10 text-rose-200 ring-rose-400/20",
                icon: "text-rose-200",
            };
        case "info":
            return {
                ring: "ring-cyan-500/15",
                glow: "from-cyan-500/10 via-cyan-400/5 to-transparent",
                badge: "bg-cyan-500/10 text-cyan-200 ring-cyan-400/20",
                icon: "text-cyan-200",
            };
        default:
            return {
                ring: "ring-white/10",
                glow: "from-white/10 via-white/5 to-transparent",
                badge: "bg-white/10 text-white/80 ring-white/15",
                icon: "text-white/80",
            };
    }
}

function pickIcon(name?: Props["icon"]) {
    switch (name) {
        case "sparkles":
            return Sparkles;
        case "trend":
            return TrendingUp;
        case "shield":
            return ShieldCheck;
        case "activity":
            return Activity;
        case "info":
            return Info;
        default:
            return Sparkles;
    }
}

export default function DashboardCard({
                                          title,
                                          value,
                                          subtitle,
                                          icon = "sparkles",
                                          tone = "default",
                                          badge,
                                          showChevron = false,
                                          onClick,
                                          className,
                                      }: Props) {
    const reduceMotion = useReducedMotion();
    const toneClasses = React.useMemo(() => getToneClasses(tone), [tone]);

    const Icon = pickIcon(icon);
    const clickable = typeof onClick === "function";

    return (
        <motion.div
            role={clickable ? "button" : undefined}
            tabIndex={clickable ? 0 : undefined}
            onClick={onClick}
            onKeyDown={(e) => {
                if (!clickable) return;
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onClick?.();
                }
            }}
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
            whileHover={
                reduceMotion
                    ? undefined
                    : {
                        y: -2,
                        scale: 1.01,
                        transition: { type: "spring", stiffness: 420, damping: 26 },
                    }
            }
            whileTap={reduceMotion ? undefined : { scale: 0.99 }}
            className={cx(
                "group relative overflow-hidden rounded-2xl",
                // premium glass base (works on both light/dark, looks best on dark)
                "border border-white/10 bg-white/[0.04] backdrop-blur-xl",
                "shadow-[0_10px_30px_-18px_rgba(0,0,0,0.6)]",
                "ring-1",
                toneClasses.ring,
                clickable && "cursor-pointer select-none",
                "focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/40",
                className
            )}
        >
            {/* glow wash */}
            <div
                aria-hidden
                className={cx(
                    "pointer-events-none absolute -inset-10 opacity-80",
                    "bg-gradient-to-br",
                    toneClasses.glow
                )}
            />

            {/* subtle grid */}
            <div
                aria-hidden
                className="pointer-events-none absolute inset-0 opacity-[0.06]"
                style={{
                    backgroundImage:
                        "linear-gradient(to right, rgba(255,255,255,.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,.35) 1px, transparent 1px)",
                    backgroundSize: "20px 20px",
                }}
            />

            <div className="relative p-6">
                <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
              <span
                  className={cx(
                      "inline-flex h-9 w-9 items-center justify-center rounded-xl",
                      "bg-white/10 ring-1 ring-white/15",
                      "shadow-[inset_0_1px_0_rgba(255,255,255,0.10)]"
                  )}
              >
                <Icon className={cx("h-4 w-4", toneClasses.icon)} />
              </span>

                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-semibold text-white/90">
                    {title}
                  </span>

                                    {badge ? (
                                        <span
                                            className={cx(
                                                "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-medium",
                                                "ring-1",
                                                toneClasses.badge
                                            )}
                                        >
                      {badge}
                    </span>
                                    ) : null}
                                </div>

                                {subtitle ? (
                                    <span className="mt-0.5 block truncate text-xs text-white/60">
                    {subtitle}
                  </span>
                                ) : null}
                            </div>
                        </div>
                    </div>

                    {showChevron ? (
                        <span
                            className={cx(
                                "inline-flex h-9 w-9 items-center justify-center rounded-xl",
                                "bg-white/5 ring-1 ring-white/10",
                                "text-white/60 transition",
                                "group-hover:text-white/85 group-hover:bg-white/10"
                            )}
                        >
              <ArrowUpRight className="h-4 w-4" />
            </span>
                    ) : null}
                </div>

                <div className="mt-5 flex items-end justify-between gap-3">
                    <motion.div
                        initial={reduceMotion ? false : { opacity: 0 }}
                        animate={reduceMotion ? undefined : { opacity: 1 }}
                        transition={{ delay: reduceMotion ? 0 : 0.05 }}
                        className="min-w-0"
                    >
                        <div className="text-3xl font-semibold tracking-tight text-white">
                            {value}
                        </div>
                    </motion.div>

                    {/* micro “pulse” dot */}
                    <div className="flex items-center gap-2">
            <span className="relative inline-flex h-2.5 w-2.5">
              <span
                  className={cx(
                      "absolute inline-flex h-full w-full rounded-full opacity-50",
                      reduceMotion ? "" : "animate-ping",
                      tone === "default" ? "bg-white/50" : "bg-cyan-400/60"
                  )}
              />
              <span
                  className={cx(
                      "relative inline-flex h-2.5 w-2.5 rounded-full",
                      tone === "default" ? "bg-white/70" : "bg-cyan-300"
                  )}
              />
            </span>
                        <span className="text-xs text-white/55">Live</span>
                    </div>
                </div>

                {/* bottom shimmer line */}
                <div
                    aria-hidden
                    className={cx(
                        "pointer-events-none mt-5 h-px w-full",
                        "bg-gradient-to-r from-transparent via-white/20 to-transparent",
                        "opacity-60"
                    )}
                />
            </div>
        </motion.div>
    );
}