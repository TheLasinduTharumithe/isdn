"use client";

import * as React from "react";
import ProtectedRoute from "@/components/ProtectedRoute";
import { listUsersByRole } from "@/services/users.service";
import { db } from "@/lib/firebase";
import { deleteDoc, doc, updateDoc } from "firebase/firestore";
import type { Role, UserDoc } from "@/types";

import { AnimatePresence, motion } from "framer-motion";
import {
    AlertTriangle,
    CheckCircle2,
    ChevronDown,
    Crown,
    Edit3,
    Filter,
    Loader2,
    Lock,
    Mail,
    RefreshCw,
    Search,
    Sparkles,
    Trash2,
    UserCircle2,
    Users,
    Warehouse,
    Truck,
    X,
    IdCard,
    Info,
    ShieldCheck,
} from "lucide-react";

const ROLES: Role[] = ["admin", "customer", "rdc", "logistics", "ho"];

function roleLabel(r: Role) {
    switch (r) {
        case "admin":
            return "Administrators";
        case "customer":
            return "Customers";
        case "rdc":
            return "RDC Staff";
        case "logistics":
            return "Logistics";
        case "ho":
            return "Head Office";
        default:
            return r;
    }
}

function roleHint(r: Role) {
    switch (r) {
        case "admin":
            return "System administrators with full control.";
        case "customer":
            return "End customers who place orders.";
        case "rdc":
            return "RDC users who approve & pack orders.";
        case "logistics":
            return "Delivery team users assigned to routes.";
        case "ho":
            return "Head Office admins with reporting access.";
        default:
            return "";
    }
}

function roleIcon(r: Role) {
    switch (r) {
        case "admin":
            return ShieldCheck;
        case "customer":
            return UserCircle2;
        case "rdc":
            return Warehouse;
        case "logistics":
            return Truck;
        case "ho":
            return Crown;
        default:
            return Users;
    }
}

function pluralize(n: number, singular: string, plural?: string) {
    const p = plural ?? `${singular}s`;
    return n === 1 ? singular : p;
}

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function clampStr(v: unknown) {
    const s = String(v ?? "").trim();
    return s.length ? s : "";
}

function isRole(v: unknown): v is Role {
    return v === "admin" || v === "customer" || v === "rdc" || v === "logistics" || v === "ho";
}

/** Guarantees a valid Role key */
function roleOfUser(u: UserDoc & { _roleKey?: Role }): Role {
    const candidate = u.role ?? u._roleKey;
    return isRole(candidate) ? candidate : "customer";
}

function isAdminUser(u: UserDoc | null | undefined) {
    return !!u && u.role === "admin";
}

/* ------------------------------- premium atoms ------------------------------ */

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
                "shadow-[0_30px_120px_-85px_rgba(0,0,0,0.95)] ring-1",
                tone === "strong"
                    ? "border-white/14 bg-black/55 ring-white/10"
                    : "border-white/10 bg-white/[0.06] ring-white/5",
                className
            )}
        >
            <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-cyan-500/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-indigo-500/10 blur-3xl" />
            {children}
        </div>
    );
}

function PillButton({
                        children,
                        onClick,
                        disabled,
                        icon: Icon,
                        className,
                    }: {
    children: React.ReactNode;
    onClick?: () => void;
    disabled?: boolean;
    icon?: React.ElementType;
    className?: string;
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

function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
    return (
        <input
            {...props}
            className={cx(
                "w-full rounded-2xl border px-4 py-2.5 text-sm text-white/90 outline-none",
                "border-white/10 bg-white/[0.04] placeholder:text-white/35",
                "focus:border-white/20 focus:bg-white/[0.06]",
                "transition-colors motion-reduce:transition-none",
                props.className
            )}
        />
    );
}

function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
    return (
        <div className="relative">
            <select
                {...props}
                className={cx(
                    "w-full appearance-none rounded-2xl border px-4 py-2.5 pr-10 text-sm text-white/90 outline-none",
                    "border-white/10 bg-white/[0.04]",
                    "focus:border-white/20 focus:bg-white/[0.06]",
                    "transition-colors motion-reduce:transition-none",
                    props.className
                )}
            />
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/55" />
        </div>
    );
}

function Field({
                   label,
                   hint,
                   error,
                   children,
               }: {
    label: string;
    hint?: string;
    error?: string | null;
    children: React.ReactNode;
}) {
    return (
        <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-3">
                <label className="text-sm font-medium text-white/85">{label}</label>
                {error ? <span className="text-xs font-medium text-rose-200">{error}</span> : null}
            </div>
            {children}
            {hint ? <div className="text-xs text-white/50">{hint}</div> : null}
        </div>
    );
}

function Toast({
                   tone,
                   title,
                   message,
                   onClose,
               }: {
    tone: "success" | "error" | "info";
    title: string;
    message?: string;
    onClose: () => void;
}) {
    const styles =
        tone === "success"
            ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-50"
            : tone === "error"
                ? "border-rose-500/25 bg-rose-500/10 text-rose-50"
                : "border-white/10 bg-white/[0.06] text-white/90";

    const Icon = tone === "success" ? CheckCircle2 : tone === "error" ? AlertTriangle : Info;

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0, y: 14, filter: "blur(10px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: 14, filter: "blur(10px)" }}
                transition={{ duration: 0.25 }}
                className={cx(
                    "fixed bottom-5 right-5 z-[90] w-[92vw] max-w-sm rounded-3xl border p-4",
                    "shadow-[0_30px_90px_-55px_rgba(0,0,0,0.9)] backdrop-blur-2xl",
                    styles
                )}
                role="status"
                aria-live="polite"
            >
                <div className="flex items-start gap-3">
                    <div className="mt-0.5 grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-white/[0.04]">
                        <Icon className="h-5 w-5 opacity-90" />
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold">{title}</div>
                        {message ? <div className="mt-1 text-sm opacity-80">{message}</div> : null}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-white/80 hover:bg-white/[0.08]"
                        aria-label="Close"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>
            </motion.div>
        </AnimatePresence>
    );
}

function Modal({
                   open,
                   title,
                   subtitle,
                   children,
                   footer,
                   onClose,
                   danger,
               }: {
    open: boolean;
    title: string;
    subtitle?: string;
    children: React.ReactNode;
    footer?: React.ReactNode;
    onClose: () => void;
    danger?: boolean;
}) {
    React.useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open, onClose]);

    if (!open) return null;

    return (
        <div className="fixed inset-0 z-[80] flex items-end justify-center p-4 sm:items-center">
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-black/60"
                onClick={onClose}
            />
            <motion.div
                initial={{ opacity: 0, y: 20, filter: "blur(10px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: 20, filter: "blur(10px)" }}
                transition={{ duration: 0.25 }}
                className="relative w-full max-w-2xl overflow-hidden rounded-3xl border border-white/10 bg-[#0b1020]/90 shadow-[0_45px_140px_-85px_rgba(0,0,0,0.95)] backdrop-blur-2xl"
            >
                <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-cyan-500/10 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-indigo-500/10 blur-3xl" />

                <div className="relative flex items-start justify-between gap-3 border-b border-white/10 px-6 py-5">
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
              <span
                  className={cx(
                      "grid h-10 w-10 place-items-center rounded-2xl border",
                      danger
                          ? "border-rose-300/20 bg-rose-500/10 text-rose-100"
                          : "border-white/10 bg-white/[0.04] text-white/85"
                  )}
              >
                {danger ? <AlertTriangle className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
              </span>
                            <div>
                                <div className="text-base font-semibold text-white">{title}</div>
                                {subtitle ? <div className="mt-1 text-sm text-white/60">{subtitle}</div> : null}
                            </div>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-white/80 hover:bg-white/[0.08]"
                        aria-label="Close"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                <div className="relative px-6 py-5">{children}</div>
                {footer ? <div className="relative border-t border-white/10 px-6 py-4">{footer}</div> : null}
            </motion.div>
        </div>
    );
}

function ErrorBanner({ message, onRetry }: { message: string; onRetry: () => void }) {
    return (
        <motion.div
            initial={{ opacity: 0, y: -6, filter: "blur(10px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.25 }}
            className="mt-6"
        >
            <GlassCard className="p-4" tone="strong">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                        <div className="mt-0.5 grid h-10 w-10 place-items-center rounded-2xl border border-rose-300/20 bg-rose-500/10 text-rose-100">
                            <AlertTriangle className="h-5 w-5" />
                        </div>
                        <div className="space-y-1">
                            <p className="font-semibold text-white">Couldn’t load users</p>
                            <p className="text-sm text-white/70">{message}</p>
                        </div>
                    </div>
                    <PillButton
                        onClick={onRetry}
                        icon={RefreshCw}
                        className="border-rose-300/20 bg-rose-500/10 text-rose-50 hover:bg-rose-500/20"
                    >
                        Retry
                    </PillButton>
                </div>
            </GlassCard>
        </motion.div>
    );
}

function LoadingSkeleton() {
    return (
        <div className="mt-6 grid gap-4">
            {Array.from({ length: 3 }).map((_, i) => (
                <GlassCard key={i} className="p-5">
                    <div className="flex items-center justify-between gap-3">
                        <div className="h-5 w-52 animate-pulse rounded bg-white/10 motion-reduce:animate-none" />
                        <div className="h-8 w-24 animate-pulse rounded-full bg-white/10 motion-reduce:animate-none" />
                    </div>
                    <div className="mt-5 space-y-2">
                        <div className="h-4 w-full animate-pulse rounded bg-white/10 motion-reduce:animate-none" />
                        <div className="h-4 w-5/6 animate-pulse rounded bg-white/10 motion-reduce:animate-none" />
                        <div className="h-4 w-2/3 animate-pulse rounded bg-white/10 motion-reduce:animate-none" />
                    </div>
                    <div className="mt-6 h-24 w-full animate-pulse rounded-2xl bg-white/5 motion-reduce:animate-none" />
                </GlassCard>
            ))}
        </div>
    );
}

function RolePill({ r, count }: { r: Role; count: number }) {
    const Icon = roleIcon(r);
    const tone =
        r === "admin"
            ? "border-fuchsia-300/20 bg-fuchsia-500/10 text-fuchsia-100"
            : r === "ho"
                ? "border-amber-300/20 bg-amber-500/10 text-amber-100"
                : r === "logistics"
                    ? "border-cyan-300/20 bg-cyan-500/10 text-cyan-100"
                    : r === "rdc"
                        ? "border-white/12 bg-white/5 text-white/85"
                        : "border-emerald-300/20 bg-emerald-500/10 text-emerald-100";

    return (
        <span className={cx("inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold", tone)}>
      <Icon className="h-3.5 w-3.5 opacity-90" />
            {roleLabel(r)} • {count} {pluralize(count, "user")}
    </span>
    );
}

function UsersTable({
                        rows,
                        onEdit,
                        onDelete,
                        busyId,
                    }: {
    rows: UserDoc[];
    onEdit: (u: UserDoc) => void;
    onDelete: (u: UserDoc) => void;
    busyId?: string | null;
}) {
    return (
        <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm">
                <thead className="sticky top-0 z-10 bg-black/30 backdrop-blur">
                <tr className="text-left text-white/60">
                    <th className="px-5 py-3 font-medium">Name</th>
                    <th className="px-5 py-3 font-medium">Email</th>
                    <th className="px-5 py-3 font-medium">Role</th>
                    <th className="px-5 py-3 font-medium">RDC ID</th>
                    <th className="px-5 py-3 font-medium">User ID</th>
                    <th className="px-5 py-3 font-medium">Actions</th>
                </tr>
                </thead>

                <tbody className="divide-y divide-white/10">
                {rows.map((u) => {
                    const isBusy = busyId === u.id;
                    const RoleIcon = roleIcon(isRole(u.role) ? u.role : "customer");
                    const isProtectedAdmin = u.role === "admin";

                    return (
                        <tr key={u.id} className="transition-colors hover:bg-white/[0.04] motion-reduce:transition-none">
                            <td className="px-5 py-3">
                                <div className="flex items-center gap-3">
                                    <div className="relative grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-white/85">
                                        <div className="pointer-events-none absolute inset-0 rounded-2xl bg-gradient-to-br from-cyan-400/10 via-transparent to-indigo-400/10" />
                                        <span className="relative text-xs font-semibold">{(u.name ?? "U").slice(0, 1).toUpperCase()}</span>
                                    </div>
                                    <div className="min-w-0">
                                        <p className="truncate font-semibold text-white/90">{u.name || "—"}</p>
                                        <p className="truncate text-xs text-white/50">{u.id}</p>
                                    </div>
                                </div>
                            </td>

                            <td className="px-5 py-3 text-white/70">
                  <span className="inline-flex items-center gap-2">
                    <Mail className="h-4 w-4 text-white/45" />
                    <span className="break-all">{u.email || "—"}</span>
                  </span>
                            </td>

                            <td className="px-5 py-3">
                                {u.role ? (
                                    <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-white/85">
                      <RoleIcon className="h-3.5 w-3.5" />
                                        {String(u.role).toUpperCase()}
                    </span>
                                ) : (
                                    <span className="text-white/40">—</span>
                                )}
                            </td>

                            <td className="px-5 py-3 text-white/70">
                                {u.rdcId ? (
                                    <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-white/85">
                      <IdCard className="h-3.5 w-3.5 text-white/50" />
                                        {u.rdcId}
                    </span>
                                ) : (
                                    <span className="text-white/40">—</span>
                                )}
                            </td>

                            <td className="px-5 py-3 text-xs text-white/50">
                                <span className="break-all font-mono">{u.id}</span>
                            </td>

                            <td className="px-5 py-3">
                                {isProtectedAdmin ? (
                                    <div className="inline-flex items-center gap-2 rounded-2xl border border-amber-300/20 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-100">
                                        <Lock className="h-4 w-4" />
                                        Admin protected
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => onEdit(u)}
                                            disabled={isBusy}
                                            className={cx(
                                                "inline-flex items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-xs font-semibold",
                                                "border-white/10 bg-white/[0.04] text-white/90 hover:bg-white/[0.07]",
                                                "transition-colors motion-reduce:transition-none",
                                                isBusy && "cursor-not-allowed opacity-60"
                                            )}
                                        >
                                            <Edit3 className="h-4 w-4" />
                                            Edit
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => onDelete(u)}
                                            disabled={isBusy}
                                            className={cx(
                                                "inline-flex items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-xs font-semibold",
                                                "border-rose-500/30 bg-rose-500/10 text-rose-50 hover:bg-rose-500/20",
                                                "transition-colors motion-reduce:transition-none",
                                                isBusy && "cursor-not-allowed opacity-60"
                                            )}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                            Delete
                                        </button>
                                    </div>
                                )}

                                <div className="mt-2 text-[11px] text-white/45">
                                    {isProtectedAdmin
                                        ? "Head Office cannot edit or delete Admin users."
                                        : "Note: Updates/deletes Firestore user profile only (not Firebase Auth account)."}
                                </div>
                            </td>
                        </tr>
                    );
                })}
                </tbody>
            </table>

            <p className="px-5 py-4 text-xs text-white/45">Tip: Scroll horizontally on mobile to see all columns. Header stays sticky.</p>
        </div>
    );
}

/* ----------------------------------- page ---------------------------------- */

export default function HoUsersPage() {
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState<string | null>(null);

    const [groups, setGroups] = React.useState<Record<Role, UserDoc[]>>({
        admin: [],
        customer: [],
        rdc: [],
        logistics: [],
        ho: [],
    });

    const [busyId, setBusyId] = React.useState<string | null>(null);

    const [toast, setToast] = React.useState<{
        tone: "success" | "error" | "info";
        title: string;
        message?: string;
    } | null>(null);

    const [query, setQuery] = React.useState("");
    const [roleFilter, setRoleFilter] = React.useState<Role | "all">("all");

    const [editOpen, setEditOpen] = React.useState(false);
    const [editUser, setEditUser] = React.useState<UserDoc | null>(null);
    const [editName, setEditName] = React.useState("");
    const [editEmail, setEditEmail] = React.useState("");
    const [editRole, setEditRole] = React.useState<Role>("customer");
    const [editRdcId, setEditRdcId] = React.useState("");
    const [editErr, setEditErr] = React.useState<string | null>(null);

    const [delOpen, setDelOpen] = React.useState(false);
    const [delUser, setDelUser] = React.useState<UserDoc | null>(null);
    const [delText, setDelText] = React.useState("");
    const [delErr, setDelErr] = React.useState<string | null>(null);

    const load = React.useCallback(async () => {
        setLoading(true);
        setError(null);

        try {
            const results = await Promise.all(ROLES.map((r) => listUsersByRole(r)));
            const next: Record<Role, UserDoc[]> = {
                admin: results[0],
                customer: results[1],
                rdc: results[2],
                logistics: results[3],
                ho: results[4],
            };
            setGroups(next);
        } catch (e: unknown) {
            const message = e instanceof Error ? e.message : "Failed to load users.";
            setError(message);
        } finally {
            setLoading(false);
        }
    }, []);

    React.useEffect(() => {
        void load();
    }, [load]);

    const totalUsers = React.useMemo(() => ROLES.reduce((sum, r) => sum + (groups[r]?.length ?? 0), 0), [groups]);

    const allUsers = React.useMemo(() => {
        const arr: Array<UserDoc & { _roleKey: Role }> = [];
        for (const r of ROLES) for (const u of groups[r] ?? []) arr.push({ ...u, _roleKey: r });
        return arr;
    }, [groups]);

    const filteredUsers = React.useMemo(() => {
        const q = query.trim().toLowerCase();
        return allUsers.filter((u) => {
            if (roleFilter !== "all") {
                const r = roleOfUser(u);
                if (r !== roleFilter) return false;
            }
            if (!q) return true;
            const hay = `${u.name ?? ""} ${u.email ?? ""} ${u.id ?? ""} ${u.rdcId ?? ""} ${u.role ?? ""}`.toLowerCase();
            return hay.includes(q);
        });
    }, [allUsers, query, roleFilter]);

    const groupedFiltered = React.useMemo(() => {
        const base: Record<Role, UserDoc[]> = {
            admin: [],
            customer: [],
            rdc: [],
            logistics: [],
            ho: [],
        };
        for (const u of filteredUsers) base[roleOfUser(u)].push(u);
        return base;
    }, [filteredUsers]);

    const openEdit = (u: UserDoc) => {
        if (isAdminUser(u)) {
            setToast({
                tone: "info",
                title: "Action blocked",
                message: "Head Office cannot edit Admin users.",
            });
            return;
        }

        setEditErr(null);
        setEditUser(u);
        setEditName(clampStr(u.name));
        setEditEmail(clampStr(u.email));
        setEditRole(isRole(u.role) ? u.role : "customer");
        setEditRdcId(clampStr(u.rdcId));
        setEditOpen(true);
    };

    const openDelete = (u: UserDoc) => {
        if (isAdminUser(u)) {
            setToast({
                tone: "info",
                title: "Action blocked",
                message: "Head Office cannot delete Admin users.",
            });
            return;
        }

        setDelErr(null);
        setDelUser(u);
        setDelText("");
        setDelOpen(true);
    };

    const closeEdit = () => {
        setEditOpen(false);
        setEditUser(null);
        setEditErr(null);
    };

    const closeDelete = () => {
        setDelOpen(false);
        setDelUser(null);
        setDelErr(null);
        setDelText("");
    };

    const saveEdit = async () => {
        setEditErr(null);
        const u = editUser;
        if (!u?.id) return;

        if (isAdminUser(u)) {
            setEditErr("Head Office cannot edit Admin users.");
            setToast({
                tone: "error",
                title: "Update blocked",
                message: "Head Office cannot edit Admin users.",
            });
            return;
        }

        const name = clampStr(editName);
        const email = clampStr(editEmail);
        const role = editRole;
        const rdcId = clampStr(editRdcId);

        if (!name) return setEditErr("Name is required.");
        if (!email) return setEditErr("Email is required.");
        if (!isRole(role)) return setEditErr("Invalid role.");

        const needsRdc = role === "rdc" || role === "logistics";
        if (needsRdc && !rdcId) return setEditErr("RDC ID is required for RDC/Logistics roles.");

        setBusyId(u.id);
        try {
            await updateDoc(doc(db, "users", u.id), { name, email, role, rdcId: rdcId || null });
            setToast({ tone: "success", title: "User updated", message: `${name} (${role}) saved successfully.` });
            closeEdit();
            await load();
        } catch (e: unknown) {
            const message = e instanceof Error ? e.message : "Failed to update user.";
            setEditErr(message);
            setToast({ tone: "error", title: "Update failed", message });
        } finally {
            setBusyId(null);
        }
    };

    const confirmDelete = async () => {
        setDelErr(null);
        const u = delUser;
        if (!u?.id) return;

        if (isAdminUser(u)) {
            setDelErr("Head Office cannot delete Admin users.");
            setToast({
                tone: "error",
                title: "Delete blocked",
                message: "Head Office cannot delete Admin users.",
            });
            return;
        }

        if (delText.trim().toUpperCase() !== "DELETE") {
            setDelErr(`Type DELETE to confirm.`);
            return;
        }

        setBusyId(u.id);
        try {
            await deleteDoc(doc(db, "users", u.id));
            setToast({ tone: "success", title: "User profile deleted", message: `Deleted Firestore user doc: ${u.id}` });
            closeDelete();
            await load();
        } catch (e: unknown) {
            const message = e instanceof Error ? e.message : "Failed to delete user.";
            setDelErr(message);
            setToast({ tone: "error", title: "Delete failed", message });
        } finally {
            setBusyId(null);
        }
    };

    const counts = React.useMemo(
        () => ({
            admin: groups.admin.length,
            customer: groups.customer.length,
            rdc: groups.rdc.length,
            logistics: groups.logistics.length,
            ho: groups.ho.length,
        }),
        [groups]
    );

    return (
        <ProtectedRoute allowRoles={["ho"]}>
            <div className="mx-auto w-full max-w-6xl px-4 pb-14 pt-6">
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                        <div>
                            <div className="flex items-center gap-2">
                <span className="grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-white/[0.04]">
                  <Users className="h-5 w-5 text-white/85" />
                </span>
                                <div>
                                    <h1 className="text-2xl font-semibold text-white">Users</h1>
                                    <p className="mt-1 text-sm text-white/60">Manage ISDN user profiles (Firestore documents).</p>
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            <PillButton onClick={load} disabled={loading} icon={RefreshCw}>
                                {loading ? "Refreshing..." : "Refresh"}
                            </PillButton>
                        </div>
                    </div>

                    <GlassCard className="mt-5 p-5">
                        <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
                            <div className="relative">
                                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
                                <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, email, uid, rdcId…" className="pl-11" />
                            </div>

                            <div className="flex items-center gap-2">
                                <Filter className="h-4 w-4 text-white/55" />
                                <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as Role | "all")}>
                                    <option value="all">All roles</option>
                                    <option value="admin">Admin</option>
                                    <option value="customer">Customer</option>
                                    <option value="rdc">RDC</option>
                                    <option value="logistics">Logistics</option>
                                    <option value="ho">Head Office</option>
                                </Select>
                            </div>
                        </div>

                        <div className="mt-4 flex flex-wrap gap-2">
                            <RolePill r="admin" count={counts.admin} />
                            <RolePill r="customer" count={counts.customer} />
                            <RolePill r="rdc" count={counts.rdc} />
                            <RolePill r="logistics" count={counts.logistics} />
                            <RolePill r="ho" count={counts.ho} />
                            <span className="ml-auto inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/85">
                Total: {totalUsers} {pluralize(totalUsers, "user")}
              </span>
                        </div>
                    </GlassCard>
                </motion.div>

                {loading ? <LoadingSkeleton /> : null}
                {error ? <ErrorBanner message={error} onRetry={load} /> : null}

                {!loading && !error ? (
                    <div className="mt-6 grid gap-4">
                        {ROLES.map((r) => {
                            const rows = groupedFiltered[r] ?? [];
                            const Icon = roleIcon(r);

                            return (
                                <GlassCard key={r} className="overflow-hidden">
                                    <div className="flex flex-col gap-3 border-b border-white/10 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                                        <div className="flex items-start gap-3">
                                            <div className="mt-0.5 grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-white/85">
                                                <Icon className="h-5 w-5" />
                                            </div>
                                            <div>
                                                <div className="text-base font-semibold text-white">
                                                    {roleLabel(r)}{" "}
                                                    <span className="ml-2 text-sm font-medium text-white/50">
                            ({rows.length})
                          </span>
                                                </div>
                                                <div className="mt-1 text-sm text-white/60">{roleHint(r)}</div>
                                            </div>
                                        </div>

                                        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-white/70">
                                            <Sparkles className="h-3.5 w-3.5" />
                                            {rows.length} {pluralize(rows.length, "user")}
                                        </div>
                                    </div>

                                    {rows.length ? (
                                        <UsersTable rows={rows} onEdit={openEdit} onDelete={openDelete} busyId={busyId} />
                                    ) : (
                                        <div className="px-5 py-8 text-sm text-white/60">
                                            No users found in this group for the current filters.
                                        </div>
                                    )}
                                </GlassCard>
                            );
                        })}
                    </div>
                ) : null}
            </div>

            <Modal
                open={editOpen}
                title="Edit user"
                subtitle={editUser?.id ? `User ID: ${editUser.id}` : undefined}
                onClose={closeEdit}
                footer={
                    <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                        <PillButton onClick={closeEdit} icon={X}>
                            Cancel
                        </PillButton>
                        <PillButton
                            onClick={saveEdit}
                            disabled={!!busyId}
                            icon={busyId ? Loader2 : CheckCircle2}
                            className="border-cyan-300/20 bg-cyan-500/10 text-cyan-50 hover:bg-cyan-500/20"
                        >
                            {busyId ? "Saving..." : "Save changes"}
                        </PillButton>
                    </div>
                }
            >
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Name" error={editErr}>
                        <Input value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Full name" />
                    </Field>

                    <Field label="Email">
                        <Input value={editEmail} onChange={(e) => setEditEmail(e.target.value)} placeholder="Email" />
                    </Field>

                    <Field label="Role" hint="Changing role affects dashboard access.">
                        <Select value={editRole} onChange={(e) => setEditRole(e.target.value as Role)}>
                            <option value="admin">admin</option>
                            <option value="customer">customer</option>
                            <option value="rdc">rdc</option>
                            <option value="logistics">logistics</option>
                            <option value="ho">ho</option>
                        </Select>
                    </Field>

                    <Field label="RDC ID" hint="Required for rdc/logistics. Optional for admin/customer/ho.">
                        <Input value={editRdcId} onChange={(e) => setEditRdcId(e.target.value)} placeholder="e.g. west" />
                    </Field>
                </div>

                {editErr ? (
                    <div className="mt-4 rounded-2xl border border-rose-300/20 bg-rose-500/10 p-3 text-sm text-rose-100">
                        {editErr}
                    </div>
                ) : null}
            </Modal>

            <Modal
                open={delOpen}
                danger
                title="Delete user profile"
                subtitle="This deletes the Firestore users/{uid} document only."
                onClose={closeDelete}
                footer={
                    <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                        <PillButton onClick={closeDelete} icon={X}>
                            Cancel
                        </PillButton>
                        <PillButton
                            onClick={confirmDelete}
                            disabled={!!busyId}
                            icon={Trash2}
                            className="border-rose-500/30 bg-rose-500/10 text-rose-50 hover:bg-rose-500/20"
                        >
                            Delete
                        </PillButton>
                    </div>
                }
            >
                <div className="space-y-3">
                    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-sm text-white/70">
                        <p className="font-semibold text-white/90">Confirm deletion</p>
                        <p className="mt-1">
                            Type <span className="font-mono font-semibold text-white">DELETE</span> to confirm.
                        </p>
                    </div>

                    <Field label="Type DELETE" error={delErr}>
                        <Input value={delText} onChange={(e) => setDelText(e.target.value)} placeholder="DELETE" />
                    </Field>

                    {delUser?.id ? (
                        <div className="text-xs text-white/55">
                            Target: <span className="font-mono text-white/80">{delUser.id}</span>
                        </div>
                    ) : null}
                </div>
            </Modal>

            {toast ? (
                <Toast
                    tone={toast.tone}
                    title={toast.title}
                    message={toast.message}
                    onClose={() => setToast(null)}
                />
            ) : null}
        </ProtectedRoute>
    );
}