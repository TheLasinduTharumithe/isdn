// src/app/admin/orders/page.tsx
"use client";

import * as React from "react";
import {
    ClipboardList,
    Search,
    Pencil,
    Trash2,
    RefreshCw,
    ShieldCheck,
    X,
    Save,
    Truck,
    User,
    Package,
    CircleDollarSign,
    CheckCircle2,
    Clock3,
    Ban,
    Send,
} from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";
import { getAllOrders, updateOrderByAdmin, deleteOrderByAdmin } from "@/services/orders.service";
import { listUsersByRole } from "@/services/users.service";
import type { Order, OrderStatus, UserDoc } from "@/types";

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

type AdminOrder = Order & {
    logisticsId?: string;
    customerName?: string;
    assignedDriverName?: string;
};

type FormState = {
    id: string;
    status: OrderStatus;
    logisticsId: string;
};

const EMPTY_FORM: FormState = {
    id: "",
    status: "PLACED",
    logisticsId: "",
};

const STATUS_OPTIONS: OrderStatus[] = [
    "PLACED",
    "APPROVED",
    "PACKED",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "CANCELLED",
];

function normalize(value: string) {
    return value.trim().toLowerCase();
}

function safeString(value: unknown) {
    return typeof value === "string" ? value : "";
}

function money(value?: number) {
    return `LKR ${Number(value ?? 0).toFixed(2)}`;
}

function getStatusIcon(status: OrderStatus) {
    switch (status) {
        case "PLACED":
            return ClipboardList;
        case "APPROVED":
            return CheckCircle2;
        case "PACKED":
            return Package;
        case "OUT_FOR_DELIVERY":
            return Send;
        case "DELIVERED":
            return Truck;
        case "CANCELLED":
            return Ban;
        default:
            return Clock3;
    }
}

function getStatusBadgeClass(status: OrderStatus) {
    switch (status) {
        case "PLACED":
            return "border-slate-400/20 bg-slate-400/10 text-slate-300";
        case "APPROVED":
            return "border-cyan-400/20 bg-cyan-400/10 text-cyan-300";
        case "PACKED":
            return "border-violet-400/20 bg-violet-400/10 text-violet-300";
        case "OUT_FOR_DELIVERY":
            return "border-amber-400/20 bg-amber-400/10 text-amber-300";
        case "DELIVERED":
            return "border-emerald-400/20 bg-emerald-400/10 text-emerald-300";
        case "CANCELLED":
            return "border-rose-400/20 bg-rose-400/10 text-rose-300";
        default:
            return "border-white/10 bg-white/5 text-slate-300";
    }
}

function formatStatus(status: OrderStatus) {
    return status.replaceAll("_", " ");
}

export default function AdminOrdersPage() {
    const [orders, setOrders] = React.useState<AdminOrder[]>([]);
    const [filteredOrders, setFilteredOrders] = React.useState<AdminOrder[]>([]);
    const [logisticsUsers, setLogisticsUsers] = React.useState<UserDoc[]>([]);

    const [search, setSearch] = React.useState("");
    const [loading, setLoading] = React.useState(true);
    const [submitting, setSubmitting] = React.useState(false);
    const [deletingId, setDeletingId] = React.useState<string | null>(null);

    const [form, setForm] = React.useState<FormState>(EMPTY_FORM);
    const [message, setMessage] = React.useState<string | null>(null);
    const [error, setError] = React.useState<string | null>(null);

    const loadOrders = React.useCallback(async () => {
        setLoading(true);
        setError(null);

        try {
            const [ordersData, logisticsData] = await Promise.all([
                getAllOrders(),
                listUsersByRole("logistics"),
            ]);

            setOrders((ordersData as AdminOrder[]) ?? []);
            setFilteredOrders((ordersData as AdminOrder[]) ?? []);
            setLogisticsUsers(logisticsData ?? []);
        } catch (err) {
            console.error(err);
            setError("Failed to load orders.");
        } finally {
            setLoading(false);
        }
    }, []);

    React.useEffect(() => {
        void loadOrders();
    }, [loadOrders]);

    React.useEffect(() => {
        const q = normalize(search);

        if (!q) {
            setFilteredOrders(orders);
            return;
        }

        setFilteredOrders(
            orders.filter((order) => {
                const blob = [
                    safeString(order.id),
                    safeString(order.customerId),
                    safeString(order.customerName),
                    safeString(order.status),
                    safeString(order.logisticsId),
                    safeString(order.assignedDriverName),
                    String(order.total ?? ""),
                ]
                    .join(" ")
                    .toLowerCase();

                return blob.includes(q);
            })
        );
    }, [search, orders]);

    function resetForm() {
        setForm(EMPTY_FORM);
    }

    function fillFormFromOrder(order: AdminOrder) {
        setForm({
            id: order.id ?? "",
            status: order.status ?? "PLACED",
            logisticsId: order.logisticsId ?? "",
        });
        setMessage(null);
        setError(null);
    }

    function onChange<K extends keyof FormState>(key: K, value: FormState[K]) {
        setForm((prev) => ({ ...prev, [key]: value }));
    }

    async function handleUpdate(e: React.FormEvent) {
        e.preventDefault();
        setSubmitting(true);
        setMessage(null);
        setError(null);

        try {
            if (!form.id.trim()) {
                setError("Please select an order to update.");
                return;
            }

            const patch: Partial<AdminOrder> = {
                status: form.status,
                logisticsId: form.logisticsId.trim() || undefined,
            };

            await updateOrderByAdmin(form.id.trim(), patch);
            setMessage("Order updated successfully.");
            await loadOrders();
            resetForm();
        } catch (err) {
            console.error(err);
            setError("Failed to update order.");
        } finally {
            setSubmitting(false);
        }
    }

    async function handleDelete(order: AdminOrder) {
        if (!order.id) return;

        const ok = window.confirm(
            `Delete order "${order.id}"?\n\nThis action removes the order document.`
        );
        if (!ok) return;

        setDeletingId(order.id);
        setMessage(null);
        setError(null);

        try {
            await deleteOrderByAdmin(order.id);
            setMessage("Order deleted successfully.");
            await loadOrders();

            if (form.id === order.id) {
                resetForm();
            }
        } catch (err) {
            console.error(err);
            setError("Failed to delete order.");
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
                                    Admin Order Management
                                </div>

                                <h1 className="mt-4 text-3xl font-bold tracking-tight text-white">
                                    Manage Orders
                                </h1>
                                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-400">
                                    View all orders, search by order ID, customer, or status, update order
                                    status, delete orders, and assign logistics staff.
                                </p>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-3">
                                <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                                    <div className="text-xs uppercase tracking-[0.18em] text-slate-500">
                                        Total Orders
                                    </div>
                                    <div className="mt-2 text-2xl font-semibold text-white">
                                        {orders.length}
                                    </div>
                                </div>

                                <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                                    <div className="text-xs uppercase tracking-[0.18em] text-slate-500">
                                        Search Results
                                    </div>
                                    <div className="mt-2 text-2xl font-semibold text-white">
                                        {filteredOrders.length}
                                    </div>
                                </div>

                                <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                                    <div className="text-xs uppercase tracking-[0.18em] text-slate-500">
                                        Logistics Users
                                    </div>
                                    <div className="mt-2 text-2xl font-semibold text-cyan-300">
                                        {logisticsUsers.length}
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
                                    <h2 className="text-lg font-semibold text-white">Update Order</h2>
                                    <p className="mt-1 text-sm text-slate-400">
                                        Select an order from the table to update status or assign logistics.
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

                            <form className="mt-5 space-y-4" onSubmit={handleUpdate}>
                                <div>
                                    <label className="mb-2 block text-sm font-medium text-slate-300">
                                        Order ID
                                    </label>
                                    <input
                                        type="text"
                                        value={form.id}
                                        disabled
                                        className="w-full cursor-not-allowed rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-400 outline-none"
                                        placeholder="Select order from table"
                                    />
                                </div>

                                <div>
                                    <label className="mb-2 block text-sm font-medium text-slate-300">
                                        Order Status
                                    </label>
                                    <select
                                        value={form.status}
                                        onChange={(e) => onChange("status", e.target.value as OrderStatus)}
                                        className="w-full appearance-none rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-cyan-400/30"
                                    >
                                        {STATUS_OPTIONS.map((status) => (
                                            <option key={status} value={status} className="bg-slate-900 text-white">
                                                {formatStatus(status)}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="mb-2 block text-sm font-medium text-slate-300">
                                        Assign Logistics
                                    </label>
                                    <select
                                        value={form.logisticsId}
                                        onChange={(e) => onChange("logisticsId", e.target.value)}
                                        className="w-full appearance-none rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-cyan-400/30"
                                    >
                                        <option value="" className="bg-slate-900 text-white">
                                            Unassigned
                                        </option>
                                        {logisticsUsers.map((user) => (
                                            <option
                                                key={user.id}
                                                value={user.id}
                                                className="bg-slate-900 text-white"
                                            >
                                                {user.name || user.email || user.id}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                                    <div className="text-sm font-medium text-white">Quick Notes</div>
                                    <div className="mt-2 space-y-2 text-xs text-slate-400">
                                        <div>• PLACED → newly submitted order</div>
                                        <div>• APPROVED → reviewed by staff</div>
                                        <div>• PACKED → prepared for dispatch</div>
                                        <div>• OUT FOR DELIVERY → handed to logistics</div>
                                        <div>• DELIVERED → completed successfully</div>
                                        <div>• CANCELLED → closed without delivery</div>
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
                                        <Save className="h-4 w-4" />
                                        {submitting ? "Updating..." : "Update Order"}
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
                                    <h2 className="text-lg font-semibold text-white">All Orders</h2>
                                    <p className="mt-1 text-sm text-slate-400">
                                        Search by order ID, customer, assigned logistics, or status.
                                    </p>
                                </div>

                                <div className="flex w-full max-w-md items-center gap-2 rounded-2xl border border-white/10 bg-black/30 px-3 py-3">
                                    <Search className="h-4 w-4 text-slate-500" />
                                    <input
                                        type="text"
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder="Search orders..."
                                        className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
                                    />
                                </div>
                            </div>

                            <div className="mt-5 overflow-hidden rounded-3xl border border-white/10">
                                <div className="overflow-x-auto">
                                    <table className="min-w-full text-left text-sm">
                                        <thead className="bg-white/5 text-slate-300">
                                        <tr>
                                            <th className="px-4 py-4 font-medium">Order</th>
                                            <th className="px-4 py-4 font-medium">Customer</th>
                                            <th className="px-4 py-4 font-medium">Total</th>
                                            <th className="px-4 py-4 font-medium">Status</th>
                                            <th className="px-4 py-4 font-medium">Logistics</th>
                                            <th className="px-4 py-4 font-medium">Actions</th>
                                        </tr>
                                        </thead>

                                        <tbody>
                                        {loading ? (
                                            <tr>
                                                <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                                                    Loading orders...
                                                </td>
                                            </tr>
                                        ) : filteredOrders.length === 0 ? (
                                            <tr>
                                                <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                                                    No orders found.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredOrders.map((order) => {
                                                const StatusIcon = getStatusIcon(order.status);

                                                return (
                                                    <tr
                                                        key={order.id}
                                                        className="border-t border-white/10 bg-transparent transition hover:bg-white/[0.03]"
                                                    >
                                                        <td className="px-4 py-4">
                                                            <div className="flex items-center gap-3">
                                                                <div className="grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-white/10 text-cyan-300">
                                                                    <ClipboardList className="h-5 w-5" />
                                                                </div>
                                                                <div>
                                                                    <div className="font-medium text-white">
                                                                        {order.id || "Unknown ID"}
                                                                    </div>
                                                                    <div className="text-xs text-slate-500">
                                                                        {order.items?.length ?? 0} items
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>

                                                        <td className="px-4 py-4">
                                                            <div className="flex items-center gap-2 text-slate-300">
                                                                <User className="h-4 w-4 text-slate-500" />
                                                                <span>{order.customerName || order.customerId || "-"}</span>
                                                            </div>
                                                        </td>

                                                        <td className="px-4 py-4">
                                                            <div className="flex items-center gap-2 text-slate-300">
                                                                <CircleDollarSign className="h-4 w-4 text-slate-500" />
                                                                <span>{money(order.total)}</span>
                                                            </div>
                                                        </td>

                                                        <td className="px-4 py-4">
                                <span
                                    className={cx(
                                        "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold",
                                        getStatusBadgeClass(order.status)
                                    )}
                                >
                                  <StatusIcon className="h-3.5 w-3.5" />
                                    {formatStatus(order.status)}
                                </span>
                                                        </td>

                                                        <td className="px-4 py-4 text-slate-300">
                                                            {order.assignedDriverName ||
                                                                order.logisticsId ||
                                                                "Unassigned"}
                                                        </td>

                                                        <td className="px-4 py-4">
                                                            <div className="flex flex-wrap gap-2">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => fillFormFromOrder(order)}
                                                                    className="inline-flex items-center gap-2 rounded-xl border border-amber-400/20 bg-amber-400/10 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-400/15"
                                                                >
                                                                    <Pencil className="h-3.5 w-3.5" />
                                                                    Edit
                                                                </button>

                                                                <button
                                                                    type="button"
                                                                    onClick={() => void handleDelete(order)}
                                                                    disabled={deletingId === order.id}
                                                                    className="inline-flex items-center gap-2 rounded-xl border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-400/15 disabled:cursor-not-allowed disabled:opacity-60"
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                    {deletingId === order.id ? "Deleting..." : "Delete"}
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })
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