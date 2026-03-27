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
    UserCog,
} from "lucide-react";

import { auth } from "@/lib/firebase";
import { getUserDoc, setMyAvatarFromFile } from "@/services/users.service";
import type { Role, UserDoc } from "@/types";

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
        case "admin":
            return "Administrator";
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
        case "admin":
            return UserCog;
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
        case "admin":
            return [
                { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
                { href: "/admin/users", label: "Users", icon: Users },
                { href: "/admin/products", label: "Products", icon: Package },
                { href: "/admin/orders", label: "Orders", icon: ClipboardList },
            ];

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

function getErrorMessage(error: unknown): string {
    if (error instanceof Error && error.message) return error.message;
    return "Failed to set avatar";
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
                const docu: UserDoc | null = await getUserDoc(u.uid);
                setRole(docu?.role ?? null);
                setUserName(docu?.name ?? null);
                setAvatarBase64(
                    (docu as UserDoc & { avatarBase64?: string | null })?.avatarBase64 ?? null
                );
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
            const dataUrl = await setMyAvatarFromFile(uid, file, {
                size: 192,
                quality: 0.82,
            });
            setAvatarBase64(dataUrl);
        } catch (error: unknown) {
            console.error(error);
            alert(getErrorMessage(error));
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
                        "bg-black/35 shadow-[0_18px_60px_rgba(0,0,0,0.45)] backdrop-blur-2xl"
                    )}
                >
                    <div
                        aria-hidden
                        className="pointer-events-none absolute -top-24 left-10 h-64 w-64 rounded-full bg-cyan-500/12 blur-3xl"
                    />
                    <div
                        aria-hidden
                        className="pointer-events-none absolute -bottom-24 right-10 h-64 w-64 rounded-full bg-indigo-500/10 blur-3xl"
                    />
                    <div
                        aria-hidden
                        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/5 via-transparent to-cyan-400/5"
                    />

                    <div className="relative flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
                        <Link
                            href="/"
                            className={cx(
                                "group flex items-center gap-3 rounded-2xl px-2 py-1.5",
                                "transition-colors hover:bg-white/5"
                            )}
                        >
              <span className="relative inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/10">
                <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" />
                <span className="absolute inset-0 rounded-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]" />
              </span>

                            <div className="leading-tight">
                                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                                    ISDN
                                    <span className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-2 py-0.5 text-[10px] font-semibold text-cyan-300">
                    Premium
                  </span>
                                </div>
                                <div className="text-[11px] text-slate-400">IslandLink Network</div>
                            </div>
                        </Link>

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
                                            "relative inline-flex items-center gap-2 rounded-2xl px-3 py-2 text-sm font-medium transition-colors",
                                            active
                                                ? "bg-cyan-400/10 text-white"
                                                : "text-slate-300 hover:bg-white/5 hover:text-white"
                                        )}
                                    >
                                        <Icon className={cx("h-4 w-4", active ? "text-cyan-300" : "text-slate-400")} />
                                        {l.label}

                                        {active ? (
                                            <motion.span
                                                layoutId="nav-active"
                                                className="absolute inset-x-2 -bottom-[6px] h-[2px] rounded-full bg-cyan-400/70"
                                                transition={{ type: "spring", stiffness: 420, damping: 36 }}
                                            />
                                        ) : null}
                                    </Link>
                                );
                            })}
                        </nav>

                        <div className="flex items-center gap-2">
              <span className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 shadow-sm sm:inline-flex">
                <RoleIcon className="h-4 w-4 text-cyan-300" />
                  {loading ? "Checking…" : role ? roleLabel(role) : "Guest"}
              </span>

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
                                            "border border-white/10 bg-white/10 transition hover:bg-white/15"
                                        )}
                                        aria-label="Change profile picture"
                                        title="Change profile picture"
                                    >
                                        {avatarBase64 ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img src={avatarBase64} alt="Profile" className="h-full w-full object-cover" />
                                        ) : (
                                            <span className="text-xs font-semibold text-white">
                        {initials(userName || undefined)}
                      </span>
                                        )}

                                        <span className="pointer-events-none absolute inset-0 grid place-items-center bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
                      <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2 py-1 text-[10px] font-semibold text-white">
                        <Camera className="h-3.5 w-3.5" />
                        Edit
                      </span>
                    </span>

                                        {savingAvatar ? (
                                            <span className="absolute inset-0 grid place-items-center bg-black/60">
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-500 border-t-cyan-400" />
                      </span>
                                        ) : null}
                                    </button>
                                </>
                            ) : null}

                            <div className="hidden items-center gap-2 md:flex">
                                {!loading && role ? (
                                    <button
                                        onClick={handleLogout}
                                        className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/10 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-white/15"
                                    >
                                        <LogOut className="h-4 w-4" />
                                        Logout
                                    </button>
                                ) : showAuthButtons ? (
                                    <>
                                        <Link
                                            href="/login"
                                            className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/10 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-white/15"
                                        >
                                            <LogIn className="h-4 w-4" />
                                            Sign in
                                        </Link>
                                        <Link
                                            href="/register"
                                            className="inline-flex items-center gap-2 rounded-2xl border border-cyan-400/20 bg-cyan-500/90 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
                                        >
                                            <UserPlus className="h-4 w-4" />
                                            Create account
                                        </Link>
                                    </>
                                ) : (
                                    <span className="inline-flex h-9 w-24 animate-pulse rounded-2xl border border-white/10 bg-white/10" />
                                )}
                            </div>

                            <button
                                type="button"
                                className={cx(
                                    "md:hidden inline-flex items-center justify-center rounded-2xl border border-white/10 bg-white/10 px-3 py-2",
                                    "text-sm font-semibold text-slate-200 transition hover:bg-white/15"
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

                    <AnimatePresence initial={false}>
                        {mobileOpen ? (
                            <motion.div
                                id="mobile-nav"
                                initial="hidden"
                                animate="show"
                                exit="exit"
                                variants={mobilePanel}
                                className="overflow-hidden border-t border-white/10 md:hidden"
                            >
                                <div className="px-4 py-4 sm:px-6">
                                    <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 shadow-sm">
                      <RoleIcon className="h-4 w-4 text-cyan-300" />
                        {loading ? "Checking…" : role ? roleLabel(role) : "Guest"}
                    </span>

                                        {!loading && role ? (
                                            <button
                                                onClick={handleLogout}
                                                className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/10 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-white/15"
                                            >
                                                <LogOut className="h-4 w-4" />
                                                Logout
                                            </button>
                                        ) : showAuthButtons ? (
                                            <div className="flex items-center gap-2">
                                                <Link
                                                    href="/login"
                                                    className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/10 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-white/15"
                                                >
                                                    <LogIn className="h-4 w-4" />
                                                    Sign in
                                                </Link>
                                                <Link
                                                    href="/register"
                                                    className="inline-flex items-center gap-2 rounded-2xl border border-cyan-400/20 bg-cyan-500/90 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
                                                >
                                                    <UserPlus className="h-4 w-4" />
                                                    Register
                                                </Link>
                                            </div>
                                        ) : (
                                            <span className="inline-flex h-9 w-24 animate-pulse rounded-2xl border border-white/10 bg-white/10" />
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
                                                        "flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-medium transition",
                                                        active
                                                            ? "border-cyan-400/20 bg-cyan-400/10 text-white"
                                                            : "border-white/10 bg-white/5 text-slate-200 hover:bg-white/10"
                                                    )}
                                                >
                          <span
                              className={cx(
                                  "grid h-9 w-9 place-items-center rounded-2xl border",
                                  active
                                      ? "border-cyan-400/20 bg-cyan-400/10 text-cyan-300"
                                      : "border-white/10 bg-white/5 text-slate-400"
                              )}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                                                    <span className="flex-1">{l.label}</span>
                                                    <span className="text-xs text-slate-500">{active ? "Active" : ""}</span>
                                                </Link>
                                            );
                                        })}
                                    </div>

                                    {!loading && !role ? (
                                        <div className="mt-4 text-xs text-slate-500">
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