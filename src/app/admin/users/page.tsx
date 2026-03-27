// src/app/admin/users/page.tsx
"use client";

import * as React from "react";
import {
    Users,
    Search,
    Plus,
    Pencil,
    Trash2,
    RefreshCw,
    ShieldCheck,
    X,
    Save,
    UserPlus,
    Mail,
    UserCog,
    Building2,
    MapPin,
} from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";
import {
    getAllUsers,
    searchUsers,
    upsertUserByAdmin,
    updateUserByAdmin,
    deleteUserByAdmin,
} from "@/services/users.service";
import type { Role, UserDoc } from "@/types";

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

type FormState = {
    id: string;
    name: string;
    email: string;
    role: Role;
    rdcId: string;
    address: string;
    lat: string;
    lng: string;
};

const EMPTY_FORM: FormState = {
    id: "",
    name: "",
    email: "",
    role: "customer",
    rdcId: "",
    address: "",
    lat: "",
    lng: "",
};

const ROLE_OPTIONS: Role[] = ["admin", "customer", "rdc", "logistics", "ho"];

function normalize(value: string) {
    return value.trim().toLowerCase();
}

function safeString(value: unknown) {
    return typeof value === "string" ? value : "";
}

function formatRole(role?: Role) {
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
            return "Unknown";
    }
}

function roleBadgeClasses(role?: Role) {
    switch (role) {
        case "admin":
            return "border-fuchsia-400/20 bg-fuchsia-400/10 text-fuchsia-300";
        case "customer":
            return "border-emerald-400/20 bg-emerald-400/10 text-emerald-300";
        case "rdc":
            return "border-cyan-400/20 bg-cyan-400/10 text-cyan-300";
        case "logistics":
            return "border-amber-400/20 bg-amber-400/10 text-amber-300";
        case "ho":
            return "border-indigo-400/20 bg-indigo-400/10 text-indigo-300";
        default:
            return "border-white/10 bg-white/5 text-slate-300";
    }
}

export default function AdminUsersPage() {
    const [users, setUsers] = React.useState<UserDoc[]>([]);
    const [filteredUsers, setFilteredUsers] = React.useState<UserDoc[]>([]);
    const [search, setSearch] = React.useState("");
    const [loading, setLoading] = React.useState(true);
    const [submitting, setSubmitting] = React.useState(false);
    const [deletingId, setDeletingId] = React.useState<string | null>(null);

    const [mode, setMode] = React.useState<"add" | "edit">("add");
    const [form, setForm] = React.useState<FormState>(EMPTY_FORM);
    const [message, setMessage] = React.useState<string | null>(null);
    const [error, setError] = React.useState<string | null>(null);

    const loadUsers = React.useCallback(async () => {
        setLoading(true);
        setError(null);

        try {
            const data = await getAllUsers();
            setUsers(data);
            setFilteredUsers(data);
        } catch (err) {
            console.error(err);
            setError("Failed to load users.");
        } finally {
            setLoading(false);
        }
    }, []);

    React.useEffect(() => {
        void loadUsers();
    }, [loadUsers]);

    React.useEffect(() => {
        const runSearch = async () => {
            try {
                if (!search.trim()) {
                    setFilteredUsers(users);
                    return;
                }

                const serviceResults = await searchUsers(search);
                const serviceMap = new Map(serviceResults.map((u) => [u.id, u]));
                const localFiltered = users.filter((u) => {
                    const q = normalize(search);
                    const blob = [
                        safeString(u.name),
                        safeString(u.email),
                        safeString(u.role),
                        safeString(u.rdcId),
                        safeString(u.address),
                    ]
                        .join(" ")
                        .toLowerCase();

                    return blob.includes(q);
                });

                const merged = [...localFiltered];
                for (const u of serviceResults) {
                    if (!merged.find((x) => x.id === u.id)) merged.push(serviceMap.get(u.id) ?? u);
                }

                setFilteredUsers(merged);
            } catch {
                const q = normalize(search);
                setFilteredUsers(
                    users.filter((u) =>
                        [
                            safeString(u.name),
                            safeString(u.email),
                            safeString(u.role),
                            safeString(u.rdcId),
                            safeString(u.address),
                        ]
                            .join(" ")
                            .toLowerCase()
                            .includes(q)
                    )
                );
            }
        };

        void runSearch();
    }, [search, users]);

    function resetForm() {
        setForm(EMPTY_FORM);
        setMode("add");
    }

    function fillFormFromUser(user: UserDoc) {
        setForm({
            id: user.id ?? "",
            name: user.name ?? "",
            email: user.email ?? "",
            role: user.role ?? "customer",
            rdcId: user.rdcId ?? "",
            address: user.address ?? "",
            lat:
                typeof user.location?.lat === "number" ? String(user.location.lat) : "",
            lng:
                typeof user.location?.lng === "number" ? String(user.location.lng) : "",
        });
        setMode("edit");
        setMessage(null);
        setError(null);
    }

    function onChange<K extends keyof FormState>(key: K, value: FormState[K]) {
        setForm((prev) => ({ ...prev, [key]: value }));
    }

    function validateForm() {
        if (!form.id.trim()) return "User ID is required.";
        if (!form.name.trim()) return "Name is required.";
        if (!form.email.trim()) return "Email is required.";

        if (form.lat.trim() && Number.isNaN(Number(form.lat))) {
            return "Latitude must be a valid number.";
        }

        if (form.lng.trim() && Number.isNaN(Number(form.lng))) {
            return "Longitude must be a valid number.";
        }

        return null;
    }

    function buildPayload() {
        const hasLat = form.lat.trim() !== "";
        const hasLng = form.lng.trim() !== "";

        return {
            name: form.name.trim(),
            email: form.email.trim(),
            role: form.role,
            rdcId: form.rdcId.trim() || undefined,
            address: form.address.trim(),
            location:
                hasLat && hasLng
                    ? {
                        lat: Number(form.lat),
                        lng: Number(form.lng),
                    }
                    : undefined,
        };
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setSubmitting(true);
        setMessage(null);
        setError(null);

        try {
            const validationError = validateForm();
            if (validationError) {
                setError(validationError);
                return;
            }

            const payload = buildPayload();

            if (mode === "add") {
                await upsertUserByAdmin(form.id.trim(), payload);
                setMessage("User created successfully.");
            } else {
                await updateUserByAdmin(form.id.trim(), payload);
                setMessage("User updated successfully.");
            }

            await loadUsers();
            resetForm();
        } catch (err) {
            console.error(err);
            setError(mode === "add" ? "Failed to create user." : "Failed to update user.");
        } finally {
            setSubmitting(false);
        }
    }

    async function handleDelete(user: UserDoc) {
        if (!user.id) return;

        const ok = window.confirm(
            `Delete user "${user.name || user.email || user.id}"?\n\nThis removes only the Firestore user document.`
        );
        if (!ok) return;

        setDeletingId(user.id);
        setMessage(null);
        setError(null);

        try {
            await deleteUserByAdmin(user.id);
            setMessage("User deleted successfully.");
            await loadUsers();

            if (form.id === user.id) {
                resetForm();
            }
        } catch (err) {
            console.error(err);
            setError("Failed to delete user.");
        } finally {
            setDeletingId(null);
        }
    }

    return (
        <ProtectedRoute allowRoles={["admin"]}>
            <main className="min-h-screen bg-transparent px-4 py-6 sm:px-6 lg:px-8">
                <div className="mx-auto max-w-7xl space-y-6">
                    {/* Header */}
                    <section className="relative overflow-hidden rounded-[30px] border border-white/10 bg-black/30 p-6 shadow-[0_20px_80px_rgba(0,0,0,0.35)] backdrop-blur-2xl">
                        <div className="pointer-events-none absolute -top-20 left-0 h-52 w-52 rounded-full bg-cyan-500/10 blur-3xl" />
                        <div className="pointer-events-none absolute -bottom-20 right-0 h-52 w-52 rounded-full bg-indigo-500/10 blur-3xl" />

                        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                            <div>
                                <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-xs font-semibold text-cyan-300">
                                    <ShieldCheck className="h-4 w-4" />
                                    Admin User Management
                                </div>

                                <h1 className="mt-4 text-3xl font-bold tracking-tight text-white">
                                    Manage Users
                                </h1>
                                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-400">
                                    View all users, search by name, email, or role, and perform full
                                    create, update, and delete operations from one screen.
                                </p>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-3">
                                <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                                    <div className="text-xs uppercase tracking-[0.18em] text-slate-500">
                                        Total Users
                                    </div>
                                    <div className="mt-2 text-2xl font-semibold text-white">
                                        {users.length}
                                    </div>
                                </div>

                                <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                                    <div className="text-xs uppercase tracking-[0.18em] text-slate-500">
                                        Search Results
                                    </div>
                                    <div className="mt-2 text-2xl font-semibold text-white">
                                        {filteredUsers.length}
                                    </div>
                                </div>

                                <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                                    <div className="text-xs uppercase tracking-[0.18em] text-slate-500">
                                        Access
                                    </div>
                                    <div className="mt-2 text-2xl font-semibold text-cyan-300">
                                        Admin
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Messages */}
                    {message ? (
                        <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-300">
                            {message}
                        </div>
                    ) : null}

                    {error ? (
                        <div className="rounded-2xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-300">
                            {error}
                        </div>
                    ) : null}

                    <section className="grid gap-6 xl:grid-cols-[1.05fr_1.65fr]">
                        {/* Form panel */}
                        <div className="rounded-[28px] border border-white/10 bg-white/5 p-5 backdrop-blur-xl">
                            <div className="flex items-center justify-between gap-3">
                                <div>
                                    <h2 className="text-lg font-semibold text-white">
                                        {mode === "add" ? "Add User" : "Update User"}
                                    </h2>
                                    <p className="mt-1 text-sm text-slate-400">
                                        {mode === "add"
                                            ? "Create a new Firestore user document."
                                            : "Edit the selected user document."}
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={resetForm}
                                    className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/10 px-3 py-2 text-sm font-medium text-slate-200 hover:bg-white/15"
                                >
                                    <X className="h-4 w-4" />
                                    Clear
                                </button>
                            </div>

                            <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
                                <div>
                                    <label className="mb-2 block text-sm font-medium text-slate-300">
                                        User ID
                                    </label>
                                    <div className="relative">
                                        <UserPlus className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                                        <input
                                            type="text"
                                            value={form.id}
                                            onChange={(e) => onChange("id", e.target.value)}
                                            disabled={mode === "edit"}
                                            placeholder="Firebase UID / custom user doc id"
                                            className={cx(
                                                "w-full rounded-2xl border border-white/10 bg-black/30 px-10 py-3 text-sm text-white outline-none",
                                                "placeholder:text-slate-500 focus:border-cyan-400/30",
                                                mode === "edit" && "cursor-not-allowed opacity-70"
                                            )}
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="mb-2 block text-sm font-medium text-slate-300">
                                        Name
                                    </label>
                                    <div className="relative">
                                        <Users className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                                        <input
                                            type="text"
                                            value={form.name}
                                            onChange={(e) => onChange("name", e.target.value)}
                                            placeholder="Enter full name"
                                            className="w-full rounded-2xl border border-white/10 bg-black/30 px-10 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-400/30"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="mb-2 block text-sm font-medium text-slate-300">
                                        Email
                                    </label>
                                    <div className="relative">
                                        <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                                        <input
                                            type="email"
                                            value={form.email}
                                            onChange={(e) => onChange("email", e.target.value)}
                                            placeholder="Enter email address"
                                            className="w-full rounded-2xl border border-white/10 bg-black/30 px-10 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-400/30"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="mb-2 block text-sm font-medium text-slate-300">
                                        Role
                                    </label>
                                    <div className="relative">
                                        <UserCog className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                                        <select
                                            value={form.role}
                                            onChange={(e) => onChange("role", e.target.value as Role)}
                                            className="w-full appearance-none rounded-2xl border border-white/10 bg-black/30 px-10 py-3 text-sm text-white outline-none focus:border-cyan-400/30"
                                        >
                                            {ROLE_OPTIONS.map((role) => (
                                                <option key={role} value={role} className="bg-slate-900 text-white">
                                                    {formatRole(role)}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                <div>
                                    <label className="mb-2 block text-sm font-medium text-slate-300">
                                        RDC ID
                                    </label>
                                    <div className="relative">
                                        <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                                        <input
                                            type="text"
                                            value={form.rdcId}
                                            onChange={(e) => onChange("rdcId", e.target.value)}
                                            placeholder="Optional assigned RDC"
                                            className="w-full rounded-2xl border border-white/10 bg-black/30 px-10 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-400/30"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="mb-2 block text-sm font-medium text-slate-300">
                                        Address
                                    </label>
                                    <div className="relative">
                                        <MapPin className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-500" />
                                        <textarea
                                            value={form.address}
                                            onChange={(e) => onChange("address", e.target.value)}
                                            rows={3}
                                            placeholder="Optional address"
                                            className="w-full rounded-2xl border border-white/10 bg-black/30 px-10 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-400/30"
                                        />
                                    </div>
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div>
                                        <label className="mb-2 block text-sm font-medium text-slate-300">
                                            Latitude
                                        </label>
                                        <input
                                            type="text"
                                            value={form.lat}
                                            onChange={(e) => onChange("lat", e.target.value)}
                                            placeholder="Optional latitude"
                                            className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-400/30"
                                        />
                                    </div>

                                    <div>
                                        <label className="mb-2 block text-sm font-medium text-slate-300">
                                            Longitude
                                        </label>
                                        <input
                                            type="text"
                                            value={form.lng}
                                            onChange={(e) => onChange("lng", e.target.value)}
                                            placeholder="Optional longitude"
                                            className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-400/30"
                                        />
                                    </div>
                                </div>

                                <div className="flex flex-wrap gap-3 pt-2">
                                    <button
                                        type="submit"
                                        disabled={submitting}
                                        className={cx(
                                            "inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold",
                                            "border border-cyan-400/20 bg-cyan-500/90 text-slate-950 hover:bg-cyan-400",
                                            "disabled:cursor-not-allowed disabled:opacity-60"
                                        )}
                                    >
                                        {mode === "add" ? (
                                            <>
                                                <Plus className="h-4 w-4" />
                                                {submitting ? "Creating..." : "Add User"}
                                            </>
                                        ) : (
                                            <>
                                                <Save className="h-4 w-4" />
                                                {submitting ? "Updating..." : "Update User"}
                                            </>
                                        )}
                                    </button>

                                    <button
                                        type="button"
                                        onClick={resetForm}
                                        className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-sm font-medium text-slate-200 hover:bg-white/15"
                                    >
                                        <RefreshCw className="h-4 w-4" />
                                        Reset
                                    </button>
                                </div>
                            </form>
                        </div>

                        {/* Table panel */}
                        <div className="rounded-[28px] border border-white/10 bg-white/5 p-5 backdrop-blur-xl">
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <h2 className="text-lg font-semibold text-white">All Users</h2>
                                    <p className="mt-1 text-sm text-slate-400">
                                        Search by name, email, role, RDC, or address.
                                    </p>
                                </div>

                                <div className="flex w-full max-w-md items-center gap-2 rounded-2xl border border-white/10 bg-black/30 px-3 py-3">
                                    <Search className="h-4 w-4 text-slate-500" />
                                    <input
                                        type="text"
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder="Search users..."
                                        className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
                                    />
                                </div>
                            </div>

                            <div className="mt-5 overflow-hidden rounded-3xl border border-white/10">
                                <div className="overflow-x-auto">
                                    <table className="min-w-full text-left text-sm">
                                        <thead className="bg-white/5 text-slate-300">
                                        <tr>
                                            <th className="px-4 py-4 font-medium">User</th>
                                            <th className="px-4 py-4 font-medium">Email</th>
                                            <th className="px-4 py-4 font-medium">Role</th>
                                            <th className="px-4 py-4 font-medium">RDC</th>
                                            <th className="px-4 py-4 font-medium">Actions</th>
                                        </tr>
                                        </thead>

                                        <tbody>
                                        {loading ? (
                                            <tr>
                                                <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                                                    Loading users...
                                                </td>
                                            </tr>
                                        ) : filteredUsers.length === 0 ? (
                                            <tr>
                                                <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                                                    No users found.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredUsers.map((user) => (
                                                <tr
                                                    key={user.id}
                                                    className="border-t border-white/10 bg-transparent transition hover:bg-white/[0.03]"
                                                >
                                                    <td className="px-4 py-4">
                                                        <div className="flex items-center gap-3">
                                                            <div className="grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-white/10 text-xs font-semibold text-white">
                                                                {safeString(user.name).trim()
                                                                    ? safeString(user.name)
                                                                        .trim()
                                                                        .split(/\s+/)
                                                                        .slice(0, 2)
                                                                        .map((p) => p[0])
                                                                        .join("")
                                                                        .toUpperCase()
                                                                    : "U"}
                                                            </div>
                                                            <div>
                                                                <div className="font-medium text-white">
                                                                    {user.name || "Unnamed User"}
                                                                </div>
                                                                <div className="text-xs text-slate-500">
                                                                    {user.id || "No ID"}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>

                                                    <td className="px-4 py-4 text-slate-300">
                                                        {user.email || "-"}
                                                    </td>

                                                    <td className="px-4 py-4">
                              <span
                                  className={cx(
                                      "inline-flex rounded-full border px-3 py-1 text-xs font-semibold",
                                      roleBadgeClasses(user.role)
                                  )}
                              >
                                {formatRole(user.role)}
                              </span>
                                                    </td>

                                                    <td className="px-4 py-4 text-slate-300">
                                                        {user.rdcId || "-"}
                                                    </td>

                                                    <td className="px-4 py-4">
                                                        <div className="flex flex-wrap gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={() => fillFormFromUser(user)}
                                                                className="inline-flex items-center gap-2 rounded-xl border border-amber-400/20 bg-amber-400/10 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-400/15"
                                                            >
                                                                <Pencil className="h-3.5 w-3.5" />
                                                                Edit
                                                            </button>

                                                            <button
                                                                type="button"
                                                                onClick={() => void handleDelete(user)}
                                                                disabled={deletingId === user.id}
                                                                className="inline-flex items-center gap-2 rounded-xl border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-400/15 disabled:cursor-not-allowed disabled:opacity-60"
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                                {deletingId === user.id ? "Deleting..." : "Delete"}
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </section>
                </div>
            </main>
        </ProtectedRoute>
    );
}