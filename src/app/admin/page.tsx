// src/app/admin/page.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import {
    LayoutDashboard,
    Users,
    Package,
    ClipboardList,
    Settings,
    ShieldCheck,
    Search,
    Plus,
    Trash2,
    Pencil,
    ArrowRight,
    Activity,
    Database,
    UserCog,
    Sparkles,
    LockKeyhole,
    Boxes,
    BadgeCheck,
    BarChart3,
    ChevronRight,
} from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function GlassOrb({
                      className,
                  }: {
    className?: string;
}) {
    return (
        <div
            className={cx(
                "pointer-events-none absolute rounded-full blur-3xl",
                className
            )}
        />
    );
}

function SectionTitle({
                          icon: Icon,
                          eyebrow,
                          title,
                          description,
                      }: {
    icon: React.ElementType;
    eyebrow: string;
    title: string;
    description: string;
}) {
    return (
        <div className="flex items-start gap-4">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-white/10 bg-white/10 text-cyan-300 shadow-[0_10px_30px_rgba(6,182,212,0.18)]">
                <Icon className="h-5 w-5" />
            </div>

            <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    {eyebrow}
                </div>
                <h2 className="mt-3 text-xl font-semibold tracking-tight text-white sm:text-2xl">
                    {title}
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">
                    {description}
                </p>
            </div>
        </div>
    );
}

function AdminCard({
                       href,
                       title,
                       description,
                       icon: Icon,
                       badge,
                       tone = "cyan",
                   }: {
    href: string;
    title: string;
    description: string;
    icon: React.ElementType;
    badge?: string;
    tone?: "cyan" | "violet" | "emerald" | "amber";
}) {
    const toneMap = {
        cyan: {
            iconBox: "text-cyan-300 border-cyan-400/20 bg-cyan-400/10",
            badge: "border-cyan-400/20 bg-cyan-400/10 text-cyan-300",
            glow: "from-cyan-400/18 via-cyan-300/5 to-transparent",
        },
        violet: {
            iconBox: "text-violet-300 border-violet-400/20 bg-violet-400/10",
            badge: "border-violet-400/20 bg-violet-400/10 text-violet-300",
            glow: "from-violet-400/18 via-fuchsia-300/5 to-transparent",
        },
        emerald: {
            iconBox: "text-emerald-300 border-emerald-400/20 bg-emerald-400/10",
            badge: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
            glow: "from-emerald-400/18 via-emerald-300/5 to-transparent",
        },
        amber: {
            iconBox: "text-amber-300 border-amber-400/20 bg-amber-400/10",
            badge: "border-amber-400/20 bg-amber-400/10 text-amber-300",
            glow: "from-amber-400/18 via-orange-300/5 to-transparent",
        },
    } as const;

    const style = toneMap[tone];

    return (
        <Link
            href={href}
            className={cx(
                "group relative overflow-hidden rounded-[28px] border border-white/10",
                "bg-white/[0.055] p-6 backdrop-blur-2xl transition-all duration-300",
                "hover:-translate-y-1.5 hover:border-white/15 hover:bg-white/[0.075]",
                "hover:shadow-[0_20px_70px_rgba(0,0,0,0.35)]"
            )}
        >
            <div
                className={cx(
                    "pointer-events-none absolute inset-0 bg-gradient-to-br opacity-0 transition-opacity duration-300 group-hover:opacity-100",
                    style.glow
                )}
            />

            <div className="relative flex items-start justify-between gap-4">
                <div
                    className={cx(
                        "grid h-14 w-14 place-items-center rounded-2xl border shadow-[0_12px_30px_rgba(0,0,0,0.18)]",
                        style.iconBox
                    )}
                >
                    <Icon className="h-6 w-6" />
                </div>

                {badge ? (
                    <span
                        className={cx(
                            "rounded-full border px-3 py-1 text-[11px] font-semibold tracking-wide",
                            style.badge
                        )}
                    >
                        {badge}
                    </span>
                ) : null}
            </div>

            <div className="relative mt-6">
                <h3 className="text-lg font-semibold tracking-tight text-white">
                    {title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                    {description}
                </p>
            </div>

            <div className="relative mt-6 flex items-center justify-between">
                <div className="inline-flex items-center gap-2 text-sm font-medium text-slate-200">
                    Open module
                </div>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-300 transition group-hover:border-cyan-400/20 group-hover:bg-cyan-400/10 group-hover:text-cyan-300">
                    <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
                </div>
            </div>
        </Link>
    );
}

function MiniStat({
                      icon: Icon,
                      label,
                      value,
                      subtext,
                  }: {
    icon: React.ElementType;
    label: string;
    value: string;
    subtext: string;
}) {
    return (
        <div className="rounded-[22px] border border-white/10 bg-black/20 px-4 py-4 backdrop-blur-xl">
            <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">
                    {label}
                </span>
                <div className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/5 text-cyan-300">
                    <Icon className="h-4 w-4" />
                </div>
            </div>

            <div className="mt-4 text-2xl font-semibold tracking-tight text-white">
                {value}
            </div>
            <p className="mt-1 text-xs text-slate-400">{subtext}</p>
        </div>
    );
}

function QuickAction({
                         href,
                         icon: Icon,
                         title,
                         desc,
                         accent,
                     }: {
    href: string;
    icon: React.ElementType;
    title: string;
    desc: string;
    accent: string;
}) {
    return (
        <Link
            href={href}
            className="group flex items-center justify-between rounded-[22px] border border-white/10 bg-white/[0.04] px-4 py-4 transition-all duration-300 hover:border-white/15 hover:bg-white/[0.07]"
        >
            <div className="flex items-center gap-4">
                <div
                    className={cx(
                        "grid h-12 w-12 place-items-center rounded-2xl border bg-white/5 shadow-[0_10px_24px_rgba(0,0,0,0.16)]",
                        accent
                    )}
                >
                    <Icon className="h-5 w-5" />
                </div>
                <div>
                    <div className="text-sm font-semibold text-white">{title}</div>
                    <div className="mt-0.5 text-xs text-slate-400">{desc}</div>
                </div>
            </div>

            <div className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-black/20 text-slate-400 transition group-hover:text-white">
                <ChevronRight className="h-4 w-4" />
            </div>
        </Link>
    );
}

function PermissionItem({
                            text,
                        }: {
    text: string;
}) {
    return (
        <div className="flex items-start gap-3 rounded-2xl border border-white/10 bg-black/20 px-4 py-3">
            <div className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-emerald-400/20 bg-emerald-400/10 text-emerald-300">
                <BadgeCheck className="h-3.5 w-3.5" />
            </div>
            <span className="text-sm leading-relaxed text-slate-300">{text}</span>
        </div>
    );
}

export default function AdminDashboardPage() {
    return (
        <ProtectedRoute allowRoles={["admin"]}>
            <main className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top,rgba(34,211,238,0.08),transparent_22%),radial-gradient(circle_at_bottom_right,rgba(99,102,241,0.09),transparent_24%),linear-gradient(to_bottom,#030712,#0b1120,#020617)] px-4 py-6 sm:px-6 lg:px-8">
                <GlassOrb className="-left-16 top-20 h-64 w-64 bg-cyan-500/10" />
                <GlassOrb className="right-0 top-0 h-72 w-72 bg-indigo-500/10" />
                <GlassOrb className="bottom-10 left-1/3 h-72 w-72 bg-fuchsia-500/10" />

                <div className="mx-auto max-w-7xl space-y-8">
                    {/* Hero */}
                    <section className="relative overflow-hidden rounded-[34px] border border-white/10 bg-white/[0.05] p-6 shadow-[0_20px_90px_rgba(0,0,0,0.42)] backdrop-blur-2xl sm:p-8 lg:p-10">
                        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.08),transparent_30%,transparent_70%,rgba(255,255,255,0.04))]" />
                        <div className="pointer-events-none absolute -left-16 top-0 h-48 w-48 rounded-full bg-cyan-400/10 blur-3xl" />
                        <div className="pointer-events-none absolute right-0 top-0 h-52 w-52 rounded-full bg-violet-400/10 blur-3xl" />
                        <div className="pointer-events-none absolute bottom-0 right-1/4 h-44 w-44 rounded-full bg-emerald-400/10 blur-3xl" />

                        <div className="relative grid gap-8 xl:grid-cols-[1.2fr_0.8fr] xl:items-center">
                            <div>
                                <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3.5 py-1.5 text-xs font-semibold text-cyan-300">
                                    <ShieldCheck className="h-4 w-4" />
                                    Enterprise Admin Workspace
                                </div>

                                <h1 className="mt-5 max-w-3xl text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
                                    Command, monitor, and manage the entire system from one premium dashboard.
                                </h1>

                                <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">
                                    Centralized administrative control for users, products, orders, and platform
                                    operations. Built for fast management, clear visibility, and smooth control
                                    across every critical workflow.
                                </p>

                                <div className="mt-6 flex flex-wrap gap-3">
                                    <Link
                                        href="/admin/users"
                                        className="inline-flex items-center gap-2 rounded-2xl border border-cyan-400/20 bg-cyan-400/10 px-5 py-3 text-sm font-semibold text-cyan-300 transition hover:bg-cyan-400/15"
                                    >
                                        <Users className="h-4 w-4" />
                                        Manage Users
                                    </Link>

                                    <Link
                                        href="/admin/products"
                                        className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-5 py-3 text-sm font-semibold text-slate-200 transition hover:bg-white/[0.08]"
                                    >
                                        <Package className="h-4 w-4" />
                                        Open Inventory
                                    </Link>
                                </div>

                                <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                    <div className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3">
                                        <div className="text-[11px] uppercase tracking-[0.2em] text-slate-500">
                                            Security
                                        </div>
                                        <div className="mt-2 text-sm font-medium text-white">
                                            Role-based control
                                        </div>
                                    </div>
                                    <div className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3">
                                        <div className="text-[11px] uppercase tracking-[0.2em] text-slate-500">
                                            Products
                                        </div>
                                        <div className="mt-2 text-sm font-medium text-white">
                                            Full lifecycle CRUD
                                        </div>
                                    </div>
                                    <div className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3">
                                        <div className="text-[11px] uppercase tracking-[0.2em] text-slate-500">
                                            Orders
                                        </div>
                                        <div className="mt-2 text-sm font-medium text-white">
                                            Real-time oversight
                                        </div>
                                    </div>
                                    <div className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3">
                                        <div className="text-[11px] uppercase tracking-[0.2em] text-slate-500">
                                            Platform
                                        </div>
                                        <div className="mt-2 text-sm font-medium text-white">
                                            Full admin access
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <MiniStat
                                    icon={Users}
                                    label="Users"
                                    value="Manage"
                                    subtext="Search, update, delete, and control all roles."
                                />
                                <MiniStat
                                    icon={Boxes}
                                    label="Products"
                                    value="Inventory"
                                    subtext="Complete product management with fast actions."
                                />
                                <MiniStat
                                    icon={ClipboardList}
                                    label="Orders"
                                    value="Track"
                                    subtext="Monitor full order flow from one place."
                                />
                                <MiniStat
                                    icon={LockKeyhole}
                                    label="System"
                                    value="Secure"
                                    subtext="Administrative permissions and control access."
                                />
                            </div>
                        </div>
                    </section>

                    {/* Main Modules */}
                    <section className="space-y-5">
                        <SectionTitle
                            icon={LayoutDashboard}
                            eyebrow="Core Modules"
                            title="Administrative control modules"
                            description="Access the main system areas with a modern glass interface designed for fast decisions, visibility, and smooth control."
                        />

                        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
                            <AdminCard
                                href="/admin/users"
                                title="Manage Users"
                                description="Review user accounts, roles, search results, permissions, and full user administration."
                                icon={Users}
                                badge="User Control"
                                tone="cyan"
                            />

                            <AdminCard
                                href="/admin/products"
                                title="Manage Products"
                                description="Create, edit, organize, and maintain inventory with a cleaner product management experience."
                                icon={Package}
                                badge="Inventory"
                                tone="emerald"
                            />

                            <AdminCard
                                href="/admin/orders"
                                title="Manage Orders"
                                description="Inspect order activity, update statuses, and keep fulfillment operations flowing smoothly."
                                icon={ClipboardList}
                                badge="Operations"
                                tone="amber"
                            />

                            <AdminCard
                                href="/admin/settings"
                                title="System Settings"
                                description="Control admin-level settings, platform behavior, access structure, and future configuration tools."
                                icon={Settings}
                                badge="System"
                                tone="violet"
                            />
                        </div>
                    </section>

                    {/* Bottom grid */}
                    <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
                        <div className="rounded-[30px] border border-white/10 bg-white/[0.05] p-6 shadow-[0_18px_60px_rgba(0,0,0,0.28)] backdrop-blur-2xl">
                            <SectionTitle
                                icon={Activity}
                                eyebrow="Quick Workflow"
                                title="Fast admin actions"
                                description="Shortcut the most common administration tasks for a smoother and more efficient working flow."
                            />

                            <div className="mt-6 grid gap-3">
                                <QuickAction
                                    href="/admin/users"
                                    icon={Search}
                                    title="Search Users"
                                    desc="Find accounts by role, email, or name."
                                    accent="border-cyan-400/20 text-cyan-300"
                                />
                                <QuickAction
                                    href="/admin/products"
                                    icon={Plus}
                                    title="Add Product"
                                    desc="Create and publish new inventory items quickly."
                                    accent="border-emerald-400/20 text-emerald-300"
                                />
                                <QuickAction
                                    href="/admin/orders"
                                    icon={Pencil}
                                    title="Update Orders"
                                    desc="Review order progress and change statuses."
                                    accent="border-amber-400/20 text-amber-300"
                                />
                                <QuickAction
                                    href="/admin/users"
                                    icon={Trash2}
                                    title="Delete Records"
                                    desc="Remove outdated or invalid system data."
                                    accent="border-rose-400/20 text-rose-300"
                                />
                            </div>
                        </div>

                        <div className="rounded-[30px] border border-white/10 bg-white/[0.05] p-6 shadow-[0_18px_60px_rgba(0,0,0,0.28)] backdrop-blur-2xl">
                            <SectionTitle
                                icon={UserCog}
                                eyebrow="Permissions"
                                title="Administrative authority"
                                description="This dashboard represents complete platform-level control for secure management across the entire application."
                            />

                            <div className="mt-6 space-y-3">
                                {[
                                    "View all user accounts, roles, and administrative privileges",
                                    "Create, update, and remove users with controlled access",
                                    "Manage product inventory, product records, and visibility states",
                                    "Monitor all orders and supervise operational workflow changes",
                                    "Search across platform entities for faster admin decisions",
                                    "Handle future configuration tools and system-level controls",
                                ].map((item) => (
                                    <PermissionItem key={item} text={item} />
                                ))}
                            </div>

                            <div className="mt-6 rounded-[24px] border border-white/10 bg-black/20 p-5">
                                <div className="flex items-center gap-3">
                                    <div className="grid h-11 w-11 place-items-center rounded-2xl border border-violet-400/20 bg-violet-400/10 text-violet-300">
                                        <BarChart3 className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-semibold text-white">
                                            Admin Insight
                                        </h3>
                                        <p className="text-xs text-slate-400">
                                            Designed for premium enterprise control and scalable system management.
                                        </p>
                                    </div>
                                </div>

                                <div className="mt-4 grid grid-cols-3 gap-3">
                                    <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-3 text-center">
                                        <div className="text-lg font-semibold text-white">100%</div>
                                        <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                                            Control
                                        </div>
                                    </div>
                                    <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-3 text-center">
                                        <div className="text-lg font-semibold text-white">CRUD</div>
                                        <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                                            Operations
                                        </div>
                                    </div>
                                    <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-3 text-center">
                                        <div className="text-lg font-semibold text-white">Secure</div>
                                        <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                                            Access
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>
                </div>
            </main>
        </ProtectedRoute>
    );
}