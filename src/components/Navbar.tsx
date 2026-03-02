"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { motion, AnimatePresence } from "framer-motion";
import {
    LayoutDashboard,
    ShoppingBag,
    ClipboardList,
    Boxes,
    Truck,
    LineChart,
    Users,
    Package,
    LogOut,
    LogIn,
    UserPlus,
    Menu,
    X,
    ShieldCheck,
    Sparkles,
    Camera,
} from "lucide-react";

import { auth } from "@/lib/firebase";
import { getUserDoc, setMyAvatarFromFile } from "@/services/users.service";
import type { Role } from "@/types";

type NavItem = { href: string; label: string; icon?: React.ElementType };

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function initials(name?: string) {
    const parts = (name || "").trim().split(/\s+/).filter(Boolean);
    const a = parts[0]?.[0] ?? "U";
    const b = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? "" : "";
    return (a + b).toUpperCase();
}

function roleLabel(role: Role) {
    switch (role) {
        case "customer":
            return "Customer";
        case "rdc":
            return "RDC";
        case "logistics":
            return "Logistics";
        case "ho":
            return "Head Office";
        default:
            return "Guest";
    }
}

function roleIcon(role: Role) {
    switch (role) {
        case "customer":
            return ShoppingBag;
        case "rdc":
            return Boxes;
        case "logistics":
            return Truck;
        case "ho":
            return ShieldCheck;
        default:
            return Sparkles;
    }
}

function buildRoleLinks(role: Role): NavItem[] {
    switch (role) {
        case "customer":
            return [
                { href: "/customer", label: "Dashboard", icon: LayoutDashboard },
                { href: "/customer/products", label: "Products", icon: ShoppingBag },
                { href: "/customer/orders", label: "Orders", icon: ClipboardList },
            ];
        case "rdc":
            return [
                { href: "/rdc", label: "Dashboard", icon: LayoutDashboard },
                { href: "/rdc/orders", label: "Orders", icon: ClipboardList },
                { href: "/rdc/inventory", label: "Inventory", icon: Boxes },
            ];
        case "logistics":
            return [
                { href: "/logistics", label: "Dashboard", icon: LayoutDashboard },
                { href: "/logistics/deliveries", label: "Deliveries", icon: Truck },
            ];
        case "ho":
            return [
                { href: "/ho", label: "Dashboard", icon: LayoutDashboard },
                { href: "/ho/analytics", label: "Analytics", icon: LineChart },
                { href: "/ho/users", label: "Users", icon: Users },
                { href: "/ho/products", label: "Products", icon: Package },
            ];
        default:
            return [];
    }
}

function isActive(pathname: string, href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(href + "/");
}

const fade = {
    hidden: { opacity: 0, y: -6, filter: "blur(6px)" },
    show: { opacity: 1, y: 0, filter: "blur(0px)" },
};

const mobilePanel = {
    hidden: { height: 0, opacity: 0 },
    show: { height: "auto", opacity: 1, transition: { duration: 0.22 } },
    exit: { height: 0, opacity: 0, transition: { duration: 0.18 } },
};

export default function Navbar() {
    const router = useRouter();
    const pathname = usePathname();

    const [role, setRole] = React.useState<Role | null>(null);
    const [loading, setLoading] = React.useState(true);
    const [mobileOpen, setMobileOpen] = React.useState(false);

    const [uid, setUid] = React.useState<string | null>(null);
    const [userName, setUserName] = React.useState<string | null>(null);
    const [avatarBase64, setAvatarBase64] = React.useState<string | null>(null);
    const [savingAvatar, setSavingAvatar] = React.useState(false);

    const fileInputRef = React.useRef<HTMLInputElement | null>(null);

    React.useEffect(() => {
        const unsub = onAuthStateChanged(auth, async (u) => {
            setLoading(true);

            if (!u) {
                setUid(null);
                setRole(null);
                setUserName(null);
                setAvatarBase64(null);
                setLoading(false);
                return;
            }

            setUid(u.uid);

            try {
                const docu = await getUserDoc(u.uid);
                setRole((docu?.role as Role) ?? null);
                setUserName((docu?.name as string) ?? null);
                setAvatarBase64(((docu as any)?.avatarBase64 as string) ?? null);
            } catch {
                setRole(null);
                setUserName(null);
                setAvatarBase64(null);
            } finally {
                setLoading(false);
            }
        });

        return () => unsub();
    }, []);

    React.useEffect(() => {
        setMobileOpen(false);
    }, [pathname]);

    React.useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") setMobileOpen(false);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);

    const handleLogout = async () => {
        await signOut(auth);
        router.replace("/login");
    };

    async function handlePickAvatar(file: File) {
        if (!uid) return;
        if (!file.type.startsWith("image/")) return;

        setSavingAvatar(true);
        try {
            const dataUrl = await setMyAvatarFromFile(uid, file, { size: 192, quality: 0.82 });
            setAvatarBase64(dataUrl);
        } catch (e: any) {
            console.error(e);
            alert(e?.message ?? "Failed to set avatar");
        } finally {
            setSavingAvatar(false);
        }
    }

    const publicLinks: NavItem[] = [
        { href: "/", label: "Home", icon: Sparkles },
        { href: "/login", label: "Login", icon: LogIn },
        { href: "/register", label: "Register", icon: UserPlus },
    ];

    const roleLinks = role ? buildRoleLinks(role) : [];
    const navLinks = !loading && role && roleLinks.length > 0 ? roleLinks : publicLinks;
    const showAuthButtons = !loading && !role;

    const RoleIcon = role ? roleIcon(role) : Sparkles;

    return (
        <header className="sticky top-3 z-50">
            <div className="mx-auto w-[calc(100%-1.5rem)] max-w-6xl">
                <motion.div
                    initial="hidden"
                    animate="show"
                    variants={fade}
                    className={cx(
                        "relative overflow-hidden rounded-3xl border border-white/10",
                        "bg-black/30 shadow-[0_18px_60px_rgba(0,0,0,0.45)] backdrop-blur-2xl"
                    )}
                >
                    {/* premium glow accents */}
                    <div
                        aria-hidden
                        className="pointer-events-none absolute -top-24 left-10 h-64 w-64 rounded-full bg-cyan-400/10 blur-3xl"
                    />
                    <div
                        aria-hidden
                        className="pointer-events-none absolute -bottom-24 right-10 h-64 w-64 rounded-full bg-indigo-400/10 blur-3xl"
                    />
                    <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/[0.06] via-transparent to-white/[0.04]" />

                    <div className="relative flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
                        {/* Brand */}
                        <Link
                            href="/"
                            className={cx(
                                "group flex items-center gap-3 rounded-2xl px-2 py-1.5",
                                "transition-colors hover:bg-white/5"
                            )}
                        >
              <span className="relative inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
                <span className="h-2.5 w-2.5 rounded-full bg-cyan-300/80" />
                <span className="absolute inset-0 rounded-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]" />
              </span>
                            <div className="leading-tight">
                                <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                                    ISDN
                                    <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold text-white/75">
                    Premium
                  </span>
                                </div>
                                <div className="text-[11px] text-slate-300/80">IslandLink Network</div>
                            </div>
                        </Link>

                        {/* Desktop Nav */}
                        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
                            {navLinks.map((l) => {
                                const active = isActive(pathname, l.href);
                                const Icon = l.icon ?? Sparkles;

                                return (
                                    <Link
                                        key={l.href}
                                        href={l.href}
                                        aria-current={active ? "page" : undefined}
                                        className={cx(
                                            "relative inline-flex items-center gap-2 rounded-2xl px-3 py-2 text-sm font-medium",
                                            "transition-colors",
                                            active
                                                ? "bg-white/10 text-slate-100"
                                                : "text-slate-200/80 hover:bg-white/5 hover:text-slate-100"
                                        )}
                                    >
                                        <Icon className="h-4 w-4 text-white/70" />
                                        {l.label}

                                        {/* active underline glow */}
                                        {active ? (
                                            <motion.span
                                                layoutId="nav-active"
                                                className="absolute inset-x-2 -bottom-[6px] h-[2px] rounded-full bg-cyan-300/60"
                                                transition={{ type: "spring", stiffness: 420, damping: 36 }}
                                            />
                                        ) : null}
                                    </Link>
                                );
                            })}
                        </nav>

                        {/* Right actions */}
                        <div className="flex items-center gap-2">
                            {/* Role chip */}
                            <span className="badge hidden sm:inline-flex items-center gap-2">
                <RoleIcon className="h-4 w-4 text-white/70" />
                                {loading ? "Checking…" : role ? roleLabel(role) : "Guest"}
              </span>

                            {/* Avatar + Upload (only when logged in) */}
                            {!loading && role && uid ? (
                                <>
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) => {
                                            const f = e.currentTarget.files?.[0];
                                            if (!f) return;
                                            void handlePickAvatar(f);
                                            e.currentTarget.value = "";
                                        }}
                                    />

                                    <button
                                        type="button"
                                        onClick={() => fileInputRef.current?.click()}
                                        className={cx(
                                            "group relative inline-flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl",
                                            "border border-white/10 bg-white/5",
                                            "transition hover:bg-white/10"
                                        )}
                                        aria-label="Change profile picture"
                                        title="Change profile picture"
                                    >
                                        {avatarBase64 ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img src={avatarBase64} alt="Profile" className="h-full w-full object-cover" />
                                        ) : (
                                            <span className="text-xs font-semibold text-slate-100">
                        {initials(userName || undefined)}
                      </span>
                                        )}

                                        {/* edit hint */}
                                        <span className="pointer-events-none absolute inset-0 grid place-items-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                      <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/10 px-2 py-1 text-[10px] font-semibold text-white/90">
                        <Camera className="h-3.5 w-3.5" />
                        Edit
                      </span>
                    </span>

                                        {savingAvatar ? (
                                            <span className="absolute inset-0 grid place-items-center bg-black/50">
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white/90" />
                      </span>
                                        ) : null}
                                    </button>
                                </>
                            ) : null}

                            {/* Desktop auth */}
                            <div className="hidden items-center gap-2 md:flex">
                                {!loading && role ? (
                                    <button
                                        onClick={handleLogout}
                                        className={cx("btn-outline text-sm inline-flex items-center gap-2")}
                                    >
                                        <LogOut className="h-4 w-4" />
                                        Logout
                                    </button>
                                ) : showAuthButtons ? (
                                    <>
                                        <Link href="/login" className="btn-outline text-sm inline-flex items-center gap-2">
                                            <LogIn className="h-4 w-4" />
                                            Sign in
                                        </Link>
                                        <Link href="/register" className="btn-primary text-sm inline-flex items-center gap-2">
                                            <UserPlus className="h-4 w-4" />
                                            Create account
                                        </Link>
                                    </>
                                ) : (
                                    <span className="inline-flex h-9 w-24 animate-pulse rounded-2xl border border-white/10 bg-white/5" />
                                )}
                            </div>

                            {/* Mobile toggle */}
                            <button
                                type="button"
                                className={cx(
                                    "md:hidden inline-flex items-center justify-center rounded-2xl border border-white/10 bg-white/5 px-3 py-2",
                                    "text-sm font-semibold text-slate-100 transition hover:bg-white/10"
                                )}
                                aria-label="Toggle menu"
                                aria-expanded={mobileOpen}
                                aria-controls="mobile-nav"
                                onClick={() => setMobileOpen((v) => !v)}
                            >
                                {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
                            </button>
                        </div>
                    </div>

                    {/* Mobile panel */}
                    <AnimatePresence initial={false}>
                        {mobileOpen ? (
                            <motion.div
                                id="mobile-nav"
                                initial="hidden"
                                animate="show"
                                exit="exit"
                                variants={mobilePanel}
                                className="md:hidden overflow-hidden border-t border-white/10"
                            >
                                <div className="px-4 py-4 sm:px-6">
                                    <div className="flex items-center justify-between">
                    <span className="badge inline-flex items-center gap-2">
                      <RoleIcon className="h-4 w-4 text-white/70" />
                        {loading ? "Checking…" : role ? roleLabel(role) : "Guest"}
                    </span>

                                        {!loading && role ? (
                                            <button onClick={handleLogout} className="btn-outline text-sm inline-flex items-center gap-2">
                                                <LogOut className="h-4 w-4" />
                                                Logout
                                            </button>
                                        ) : showAuthButtons ? (
                                            <div className="flex items-center gap-2">
                                                <Link href="/login" className="btn-outline text-sm inline-flex items-center gap-2">
                                                    <LogIn className="h-4 w-4" />
                                                    Sign in
                                                </Link>
                                                <Link href="/register" className="btn-primary text-sm inline-flex items-center gap-2">
                                                    <UserPlus className="h-4 w-4" />
                                                    Register
                                                </Link>
                                            </div>
                                        ) : (
                                            <span className="inline-flex h-9 w-24 animate-pulse rounded-2xl border border-white/10 bg-white/5" />
                                        )}
                                    </div>

                                    <div className="mt-4 grid gap-2">
                                        {navLinks.map((l) => {
                                            const active = isActive(pathname, l.href);
                                            const Icon = l.icon ?? Sparkles;
                                            return (
                                                <Link
                                                    key={l.href}
                                                    href={l.href}
                                                    aria-current={active ? "page" : undefined}
                                                    className={cx(
                                                        "flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3",
                                                        "text-sm font-medium text-slate-100 transition hover:bg-white/10",
                                                        active && "border-white/20 bg-white/10"
                                                    )}
                                                >
                          <span className="grid h-9 w-9 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-white/85">
                            <Icon className="h-4 w-4" />
                          </span>
                                                    <span className="flex-1">{l.label}</span>
                                                    <span className="text-xs text-white/45">{active ? "Active" : ""}</span>
                                                </Link>
                                            );
                                        })}
                                    </div>

                                    {!loading && !role ? (
                                        <div className="mt-4 text-xs text-slate-300/70">
                                            Sign in to access role-based dashboards.
                                        </div>
                                    ) : null}
                                </div>
                            </motion.div>
                        ) : null}
                    </AnimatePresence>
                </motion.div>
            </div>
        </header>
    );
}