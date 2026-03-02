// src/app/page.tsx
"use client";

import Link from "next/link";
import * as React from "react";
import { motion, useMotionValue, useSpring, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  ShieldCheck,
  Truck,
  Package,
  LineChart,
  Zap,
  MapPinned,
  Lock,
  Sparkles,
  Layers,
  CheckCircle2,
  Globe,
  Boxes,
  ScanEye,
} from "lucide-react";

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

/* ----------------------------- Premium Cursor ----------------------------- */
function FancyCursor() {
  const reduce = useReducedMotion();

  const x = useMotionValue(-100);
  const y = useMotionValue(-100);

  const sx = useSpring(x, { stiffness: 800, damping: 45, mass: 0.55 });
  const sy = useSpring(y, { stiffness: 800, damping: 45, mass: 0.55 });

  React.useEffect(() => {
    if (reduce) return;
    const onMove = (e: MouseEvent) => {
      x.set(e.clientX);
      y.set(e.clientY);
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, [reduce, x, y]);

  if (reduce) return null;

  return (
      <>
        {/* core */}
        <motion.div
            aria-hidden
            className="pointer-events-none fixed left-0 top-0 z-[9999] h-2.5 w-2.5 rounded-full bg-cyan-200/95 mix-blend-screen"
            style={{ x: sx, y: sy, translateX: "-50%", translateY: "-50%" }}
        />
        {/* halo */}
        <motion.div
            aria-hidden
            className="pointer-events-none fixed left-0 top-0 z-[9998] h-12 w-12 rounded-full border border-white/10 bg-white/[0.05] backdrop-blur-md mix-blend-screen"
            style={{ x: sx, y: sy, translateX: "-50%", translateY: "-50%" }}
        />
        {/* soft glow */}
        <motion.div
            aria-hidden
            className="pointer-events-none fixed left-0 top-0 z-[9997] h-24 w-24 rounded-full bg-cyan-400/10 blur-2xl mix-blend-screen"
            style={{ x: sx, y: sy, translateX: "-50%", translateY: "-50%" }}
        />
      </>
  );
}

/* ----------------------------- Anim presets ------------------------------ */
const fadeUp = {
  hidden: { opacity: 0, y: 16, filter: "blur(10px)" },
  show: { opacity: 1, y: 0, filter: "blur(0px)" },
};

const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
};

function Badge({ icon: Icon, text }: { icon: React.ElementType; text: string }) {
  return (
      <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-xs font-semibold text-white/80">
      <Icon className="h-4 w-4 text-cyan-200/90" />
        {text}
    </span>
  );
}

function StatCard({
                    icon: Icon,
                    label,
                    value,
                    note,
                  }: {
  icon: React.ElementType;
  label: string;
  value: string;
  note: string;
}) {
  return (
      <motion.div
          variants={fadeUp}
          whileHover={{ y: -4, scale: 1.01 }}
          transition={{ type: "spring", stiffness: 330, damping: 24 }}
          className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 shadow-[0_20px_70px_-45px_rgba(0,0,0,0.85)] backdrop-blur"
      >
        <div className="flex items-center justify-between">
          <div className="grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-white/[0.06] text-white/90">
            <Icon className="h-5 w-5" />
          </div>
          <span className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-[11px] font-semibold text-white/75">
          Live
        </span>
        </div>
        <div className="mt-3 text-xs text-white/55">{label}</div>
        <div className="mt-1 text-2xl font-semibold tracking-tight text-white/95">{value}</div>
        <div className="mt-2 text-xs text-white/45">{note}</div>
      </motion.div>
  );
}

function FeatureCard({
                       icon: Icon,
                       title,
                       desc,
                     }: {
  icon: React.ElementType;
  title: string;
  desc: string;
}) {
  return (
      <motion.div
          variants={fadeUp}
          whileHover={{ y: -3 }}
          transition={{ type: "spring", stiffness: 360, damping: 26 }}
          className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_22px_70px_-50px_rgba(0,0,0,0.8)] backdrop-blur"
      >
        <div className="flex items-start gap-3">
          <div className="mt-0.5 grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-white/[0.06] text-white/90">
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="text-sm font-semibold text-white/90">{title}</div>
            <div className="text-sm text-white/60">{desc}</div>
          </div>
        </div>
      </motion.div>
  );
}

/** tiny helper for 3D tilt on the preview panel */
function useTilt(max = 7) {
  const reduce = useReducedMotion();
  const ref = React.useRef<HTMLDivElement | null>(null);
  const [style, setStyle] = React.useState<React.CSSProperties>({});

  React.useEffect(() => {
    if (reduce) return;
    const el = ref.current;
    if (!el) return;

    const onMove = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      const rx = (py - 0.5) * -max;
      const ry = (px - 0.5) * max;
      setStyle({ transform: `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg)` });
    };
    const onLeave = () => setStyle({ transform: "perspective(900px) rotateX(0deg) rotateY(0deg)" });

    el.addEventListener("mousemove", onMove);
    el.addEventListener("mouseleave", onLeave);
    return () => {
      el.removeEventListener("mousemove", onMove);
      el.removeEventListener("mouseleave", onLeave);
    };
  }, [reduce, max]);

  return { ref, style };
}

export default function HomePage() {
  const reduce = useReducedMotion();
  const tilt = useTilt(8);

  return (
      <div className="relative space-y-12 cursor-none">
        <FancyCursor />

        {/* GLOBAL premium backdrop (page-scoped; layout already has bg too) */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          {/* moving orb */}
          <motion.div
              className="absolute -top-48 left-[-15%] h-[680px] w-[680px] rounded-full bg-cyan-500/10 blur-[140px]"
              animate={reduce ? undefined : { x: [0, 40, 0], y: [0, 18, 0] }}
              transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.div
              className="absolute -bottom-56 right-[-12%] h-[760px] w-[760px] rounded-full bg-indigo-500/10 blur-[160px]"
              animate={reduce ? undefined : { x: [0, -40, 0], y: [0, -18, 0] }}
              transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
          />

          {/* subtle grid */}
          <div className="absolute inset-0 opacity-[0.55] [background-image:linear-gradient(to_right,rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.03)_1px,transparent_1px)] [background-size:56px_56px]" />

          {/* vignette */}
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,rgba(0,0,0,0.65)_80%)]" />

          {/* noise (CSS-only) */}
          <div className="absolute inset-0 opacity-[0.08] mix-blend-overlay [background-image:url('data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22160%22 height=%22160%22%3E%3Cfilter id=%22n%22%3E%3CfeTurbulence type=%22fractalNoise%22 baseFrequency=%220.9%22 numOctaves=%223%22 stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Crect width=%22160%22 height=%22160%22 filter=%22url(%23n)%22 opacity=%220.35%22/%3E%3C/svg%3E')]" />
        </div>

        {/* HERO */}
        <section className="relative overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.03] shadow-[0_35px_110px_-70px_rgba(0,0,0,0.95)] backdrop-blur-xl">
          {/* inner top gloss */}
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-white/[0.10] to-transparent" />

          <div className="relative grid gap-10 p-6 sm:p-10 lg:grid-cols-2 lg:items-center">
            {/* Left */}
            <motion.div initial="hidden" animate="show" variants={stagger} className="space-y-6">
              <motion.div variants={fadeUp} className="flex flex-wrap gap-2">
                <Badge icon={Sparkles} text="Premium • Liquid Glass UI" />
                <Badge icon={Lock} text="Role-based Security" />
                <Badge icon={Globe} text="Island-wide Distribution" />
              </motion.div>

              <motion.h1
                  variants={fadeUp}
                  className="text-balance text-4xl font-semibold tracking-tight text-white sm:text-5xl"
              >
                ISDN — IslandLink Sales Distribution Network
              </motion.h1>

              <motion.p variants={fadeUp} className="text-pretty text-base leading-relaxed text-white/65 sm:text-lg">
                A modern platform to manage products, orders, payments, inventory and logistics tracking—designed with a
                premium enterprise experience.
              </motion.p>

              <motion.div variants={fadeUp} className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                    href="/login"
                    className={cx(
                        "group inline-flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold",
                        "border border-white/10 bg-white/[0.08] text-white shadow-[0_20px_60px_-40px_rgba(0,0,0,0.9)]",
                        "hover:bg-white/[0.12] transition-colors motion-reduce:transition-none sm:w-auto"
                    )}
                >
                  Sign in
                  <motion.span
                      aria-hidden
                      initial={{ x: 0 }}
                      whileHover={{ x: 4 }}
                      transition={{ type: "spring", stiffness: 420, damping: 26 }}
                      className="text-white/85"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </motion.span>
                </Link>

                <Link
                    href="/register"
                    className={cx(
                        "inline-flex w-full items-center justify-center rounded-2xl px-5 py-3 text-sm font-semibold",
                        "border border-white/10 bg-white/[0.04] text-white/90 hover:bg-white/[0.07]",
                        "transition-colors motion-reduce:transition-none sm:w-auto"
                    )}
                >
                  Create account
                </Link>

                <div className="text-xs text-white/55 sm:pl-2">Secure access • Premium dashboards</div>
              </motion.div>

              <motion.div variants={fadeUp} className="grid gap-3 pt-1 sm:grid-cols-3">
                {[
                  { t: "Fast onboarding", d: "Register and start instantly.", i: Zap },
                  { t: "Live tracking", d: "Driver route + ETA updates.", i: MapPinned },
                  { t: "Inventory safe", d: "Transaction-based updates.", i: ShieldCheck },
                ].map((b) => (
                    <div key={b.t} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                      <div className="flex items-center gap-2 text-sm font-semibold text-white/90">
                        <b.i className="h-4 w-4 text-cyan-200/90" />
                        {b.t}
                      </div>
                      <div className="mt-1 text-xs text-white/55">{b.d}</div>
                    </div>
                ))}
              </motion.div>

              <motion.div variants={fadeUp} className="flex flex-wrap gap-2">
                {[
                  { icon: Layers, label: "Clean service layer" },
                  { icon: ScanEye, label: "Audit-friendly flow" },
                  { icon: CheckCircle2, label: "Production-ready UI" },
                ].map((x) => (
                    <span
                        key={x.label}
                        className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-white/75"
                    >
                  <x.icon className="h-4 w-4 text-white/65" />
                      {x.label}
                </span>
                ))}
              </motion.div>
            </motion.div>

            {/* Right Preview */}
            <motion.div
                initial={{ opacity: 0, y: 18, filter: "blur(12px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={{ duration: 0.65, ease: "easeOut" }}
                className="lg:pl-6"
            >
              <div
                  ref={tilt.ref}
                  style={tilt.style}
                  className="rounded-[26px] border border-white/10 bg-gradient-to-b from-white/[0.10] to-white/[0.04] p-5 shadow-[0_30px_90px_-60px_rgba(0,0,0,0.95)] backdrop-blur-xl transition-transform"
              >
                {/* top chrome */}
                <div className="flex items-center justify-between pb-4">
                  <div className="flex items-center gap-2">
                    <div className="h-2.5 w-2.5 rounded-full bg-rose-400/70" />
                    <div className="h-2.5 w-2.5 rounded-full bg-amber-300/70" />
                    <div className="h-2.5 w-2.5 rounded-full bg-emerald-300/70" />
                  </div>
                  <span className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-[11px] font-semibold text-white/75">
                  Dashboard Preview
                </span>
                </div>

                <motion.div initial="hidden" animate="show" variants={stagger} className="grid gap-4">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <StatCard icon={Package} label="Total Orders" value="1,248" note="Last 30 days" />
                    <StatCard icon={Truck} label="Delivered" value="978" note="78% completion" />
                    <StatCard icon={LineChart} label="Sales" value="LKR 6.2M" note="Net revenue" />
                  </div>

                  {/* lifecycle */}
                  <motion.div variants={fadeUp} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-semibold text-white/90">Order Lifecycle</div>
                        <div className="text-xs text-white/55">From placement to delivery</div>
                      </div>
                      <span className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-[11px] font-semibold text-white/70">
                      Realtime-ready
                    </span>
                    </div>

                    <div className="mt-4 grid gap-2">
                      {[
                        { label: "PLACED", value: 36 },
                        { label: "APPROVED", value: 52 },
                        { label: "PACKED", value: 64 },
                        { label: "OUT_FOR_DELIVERY", value: 78 },
                        { label: "DELIVERED", value: 90 },
                      ].map((s) => (
                          <div key={s.label} className="grid gap-1">
                            <div className="flex items-center justify-between text-xs text-white/55">
                              <span className="font-medium text-white/80">{s.label}</span>
                              <span>{s.value}%</span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                              <motion.div
                                  className="h-full rounded-full bg-cyan-300/35"
                                  initial={{ width: 0 }}
                                  animate={{ width: `${s.value}%` }}
                                  transition={{ duration: 0.9, ease: "easeOut" }}
                              />
                            </div>
                          </div>
                      ))}
                    </div>
                  </motion.div>

                  {/* logistics */}
                  <motion.div variants={fadeUp} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-semibold text-white/90">Logistics Tracking</div>
                        <div className="text-xs text-white/55">RDC → Customer with driver updates</div>
                      </div>
                      <span className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-[11px] font-semibold text-white/70">
                      Map + Route
                    </span>
                    </div>

                    <div className="mt-4 grid gap-2 text-xs text-white/60">
                      <div className="flex items-center justify-between">
                        <span>Driver status</span>
                        <span className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-[11px] font-semibold text-white/75">
                        On route
                      </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>ETA</span>
                        <span className="text-white/90">~ 22 min</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Last update</span>
                        <span className="text-white/90">Just now</span>
                      </div>
                    </div>

                    <div className="mt-4 h-28 rounded-2xl border border-white/10 bg-gradient-to-r from-white/[0.06] to-transparent" />
                    <div className="mt-2 text-[11px] text-white/40">
                      Preview only — actual dashboards reflect live data.
                    </div>
                  </motion.div>
                </motion.div>
              </div>

              <div className="mt-4 text-center text-xs text-white/45">
                Built with Next.js + TypeScript + Tailwind + Firebase
              </div>
            </motion.div>
          </div>
        </section>

        {/* FEATURES */}
        <section className="grid gap-6 lg:grid-cols-12">
          <motion.div
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: "-80px" }}
              variants={stagger}
              className="lg:col-span-5"
          >
            <motion.div variants={fadeUp} className="space-y-3">
              <h2 className="text-xl font-semibold text-white sm:text-2xl">Everything your team needs</h2>
              <p className="text-sm leading-relaxed text-white/60">
                End-to-end order lifecycle with role dashboards for customers, RDC, logistics, and head office.
              </p>
            </motion.div>

            <div className="mt-6 grid gap-3">
              <FeatureCard icon={ShieldCheck} title="Role-based dashboards" desc="Protected experiences with clean routing." />
              <FeatureCard icon={Boxes} title="Inventory consistency" desc="Safe adjustments using transactional updates." />
              <FeatureCard icon={LineChart} title="Payments & invoicing" desc="Simple payment flow + printable invoices." />
              <FeatureCard icon={Truck} title="Delivery tracking" desc="Live location updates and tracking lifecycle." />
            </div>
          </motion.div>

          <motion.div
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: "-80px" }}
              variants={stagger}
              className="lg:col-span-7"
          >
            <motion.div variants={fadeUp} className="rounded-[28px] border border-white/10 bg-white/[0.03] p-6 backdrop-blur-xl sm:p-8">
              <div className="space-y-2">
                <h3 className="text-lg font-semibold text-white">Get started in minutes</h3>
                <p className="text-sm text-white/60">Sign in to access your role dashboard, or create an account.</p>
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <motion.div whileHover={{ y: -3 }} transition={{ type: "spring", stiffness: 320, damping: 25 }} className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white/90">
                    <Lock className="h-4 w-4 text-cyan-200/90" />
                    Already have an account?
                  </div>
                  <div className="mt-1 text-sm text-white/60">Access your dashboard and continue your workflow.</div>
                  <Link
                      href="/login"
                      className="mt-4 inline-flex w-full items-center justify-center rounded-2xl border border-white/10 bg-white/[0.08] px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/[0.12] transition-colors motion-reduce:transition-none"
                  >
                    Sign in
                  </Link>
                </motion.div>

                <motion.div whileHover={{ y: -3 }} transition={{ type: "spring", stiffness: 320, damping: 25 }} className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white/90">
                    <Sparkles className="h-4 w-4 text-cyan-200/90" />
                    New to ISDN?
                  </div>
                  <div className="mt-1 text-sm text-white/60">Register your role and start managing operations.</div>
                  <Link
                      href="/register"
                      className="mt-4 inline-flex w-full items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-semibold text-white/90 hover:bg-white/[0.07] transition-colors motion-reduce:transition-none"
                  >
                    Create account
                  </Link>
                </motion.div>
              </div>

              <div className="mt-6 rounded-2xl border border-white/10 bg-gradient-to-r from-cyan-400/10 to-indigo-400/10 p-5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="text-sm font-semibold text-white/90">Secure, scalable, production-ready</div>
                    <div className="text-sm text-white/60">Clean architecture with protected routing + service layer.</div>
                  </div>
                  <Link
                      href="/register"
                      className="inline-flex items-center justify-center rounded-2xl border border-white/10 bg-white/[0.08] px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/[0.12] transition-colors motion-reduce:transition-none"
                  >
                    Start now <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </div>
              </div>
            </motion.div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur">
                <div className="flex items-center gap-2 text-sm font-semibold text-white/90">
                  <Zap className="h-4 w-4 text-cyan-200/90" />
                  Responsive UI
                </div>
                <div className="mt-1 text-sm text-white/60">Premium spacing and readable layouts for mobile + desktop.</div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur">
                <div className="flex items-center gap-2 text-sm font-semibold text-white/90">
                  <ShieldCheck className="h-4 w-4 text-cyan-200/90" />
                  Clean structure
                </div>
                <div className="mt-1 text-sm text-white/60">Reusable components with minimal, production-ready complexity.</div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* FOOTER */}
        <footer className="pb-6 pt-2">
          <div className="flex flex-col gap-2 border-t border-white/10 pt-6 text-xs text-white/50 sm:flex-row sm:items-center sm:justify-between">
            <div>© {new Date().getFullYear()} ISDN. All rights reserved.</div>
            <div className="flex items-center gap-4">
              <Link href="/login" className="hover:text-white transition-colors motion-reduce:transition-none">
                Login
              </Link>
              <Link href="/register" className="hover:text-white transition-colors motion-reduce:transition-none">
                Register
              </Link>
            </div>
          </div>
        </footer>
      </div>
  );
}