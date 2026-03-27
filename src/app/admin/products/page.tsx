// src/app/admin/products/page.tsx
"use client";

import * as React from "react";
import Image from "next/image";
import {
    Package,
    Search,
    Plus,
    Pencil,
    Trash2,
    RefreshCw,
    ShieldCheck,
    X,
    Save,
    Boxes,
    Tag,
    Barcode,
    DollarSign,
    FileText,
    Image as ImageIcon,
    CheckCircle2,
    Ban,
} from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";
import {
    getAllProducts,
    searchProducts,
    addProductByAdmin,
    updateProductByAdmin,
    deleteProductByAdmin,
} from "@/services/products.service";
import type { Product } from "@/types";

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

type FormState = {
    id: string;
    name: string;
    sku: string;
    category: string;
    price: string;
    stock: string;
    imageUrl: string;
    description: string;
    active: boolean;
};

const EMPTY_FORM: FormState = {
    id: "",
    name: "",
    sku: "",
    category: "",
    price: "",
    stock: "",
    imageUrl: "",
    description: "",
    active: true,
};

function normalize(value: string) {
    return value.trim().toLowerCase();
}

function safeString(value: unknown) {
    return typeof value === "string" ? value : "";
}

function money(value?: number) {
    return `LKR ${Number(value ?? 0).toFixed(2)}`;
}

function statusBadge(active?: boolean) {
    return active
        ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-300"
        : "border-rose-400/20 bg-rose-400/10 text-rose-300";
}

export default function AdminProductsPage() {
    const [products, setProducts] = React.useState<Product[]>([]);
    const [filteredProducts, setFilteredProducts] = React.useState<Product[]>([]);
    const [search, setSearch] = React.useState("");
    const [loading, setLoading] = React.useState(true);
    const [submitting, setSubmitting] = React.useState(false);
    const [deletingId, setDeletingId] = React.useState<string | null>(null);

    const [mode, setMode] = React.useState<"add" | "edit">("add");
    const [form, setForm] = React.useState<FormState>(EMPTY_FORM);
    const [message, setMessage] = React.useState<string | null>(null);
    const [error, setError] = React.useState<string | null>(null);

    const loadProducts = React.useCallback(async () => {
        setLoading(true);
        setError(null);

        try {
            const data = await getAllProducts();
            setProducts(data);
            setFilteredProducts(data);
        } catch (err) {
            console.error(err);
            setError("Failed to load products.");
        } finally {
            setLoading(false);
        }
    }, []);

    React.useEffect(() => {
        void loadProducts();
    }, [loadProducts]);

    React.useEffect(() => {
        const runSearch = async () => {
            try {
                if (!search.trim()) {
                    setFilteredProducts(products);
                    return;
                }

                const serviceResults = await searchProducts(search);
                const serviceMap = new Map(serviceResults.map((p: Product) => [p.id, p]));
                const localFiltered = products.filter((p) => {
                    const q = normalize(search);
                    const blob = [
                        safeString(p.name),
                        safeString(p.sku),
                        safeString(p.category),
                        safeString(p.description),
                        String(p.price ?? ""),
                        String(p.stock ?? ""),
                        p.active ? "active" : "inactive",
                    ]
                        .join(" ")
                        .toLowerCase();

                    return blob.includes(q);
                });

                const merged = [...localFiltered];
                for (const p of serviceResults) {
                    if (!merged.find((x) => x.id === p.id)) merged.push(serviceMap.get(p.id) ?? p);
                }

                setFilteredProducts(merged);
            } catch {
                const q = normalize(search);
                setFilteredProducts(
                    products.filter((p) =>
                        [
                            safeString(p.name),
                            safeString(p.sku),
                            safeString(p.category),
                            safeString(p.description),
                            String(p.price ?? ""),
                            String(p.stock ?? ""),
                            p.active ? "active" : "inactive",
                        ]
                            .join(" ")
                            .toLowerCase()
                            .includes(q)
                    )
                );
            }
        };

        void runSearch();
    }, [search, products]);

    function resetForm() {
        setForm(EMPTY_FORM);
        setMode("add");
    }

    function fillFormFromProduct(product: Product) {
        setForm({
            id: product.id ?? "",
            name: product.name ?? "",
            sku: product.sku ?? "",
            category: product.category ?? "",
            price: product.price != null ? String(product.price) : "",
            stock: product.stock != null ? String(product.stock) : "",
            imageUrl: product.imageUrl ?? "",
            description: product.description ?? "",
            active: Boolean(product.active),
        });

        setMode("edit");
        setMessage(null);
        setError(null);
    }

    function onChange<K extends keyof FormState>(key: K, value: FormState[K]) {
        setForm((prev) => ({ ...prev, [key]: value }));
    }

    function validateForm() {
        if (!form.name.trim()) return "Product name is required.";
        if (!form.sku.trim()) return "SKU is required.";
        if (!form.price.trim()) return "Price is required.";
        if (Number.isNaN(Number(form.price))) return "Price must be a valid number.";
        if (form.stock.trim() && Number.isNaN(Number(form.stock))) {
            return "Stock must be a valid number.";
        }
        return null;
    }

    function buildPayload() {
        return {
            name: form.name.trim(),
            sku: form.sku.trim(),
            category: form.category.trim(),
            price: Number(form.price),
            stock: form.stock.trim() === "" ? 0 : Number(form.stock),
            imageUrl: form.imageUrl.trim(),
            description: form.description.trim(),
            active: form.active,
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
                await addProductByAdmin(payload);
                setMessage("Product created successfully.");
            } else {
                if (!form.id.trim()) {
                    setError("Missing product ID for update.");
                    return;
                }
                await updateProductByAdmin(form.id.trim(), payload);
                setMessage("Product updated successfully.");
            }

            await loadProducts();
            resetForm();
        } catch (err) {
            console.error(err);
            setError(mode === "add" ? "Failed to create product." : "Failed to update product.");
        } finally {
            setSubmitting(false);
        }
    }

    async function handleDelete(product: Product) {
        if (!product.id) return;

        const ok = window.confirm(
            `Delete product "${product.name || product.id}"?\n\nThis action removes the product document.`
        );
        if (!ok) return;

        setDeletingId(product.id);
        setMessage(null);
        setError(null);

        try {
            await deleteProductByAdmin(product.id);
            setMessage("Product deleted successfully.");
            await loadProducts();

            if (form.id === product.id) {
                resetForm();
            }
        } catch (err) {
            console.error(err);
            setError("Failed to delete product.");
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
                                    Admin Product Management
                                </div>

                                <h1 className="mt-4 text-3xl font-bold tracking-tight text-white">
                                    Manage Products
                                </h1>
                                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-400">
                                    View all products, search by name, SKU, category, or status, and perform
                                    full create, update, and delete operations.
                                </p>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-3">
                                <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                                    <div className="text-xs uppercase tracking-[0.18em] text-slate-500">
                                        Total Products
                                    </div>
                                    <div className="mt-2 text-2xl font-semibold text-white">
                                        {products.length}
                                    </div>
                                </div>

                                <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                                    <div className="text-xs uppercase tracking-[0.18em] text-slate-500">
                                        Search Results
                                    </div>
                                    <div className="mt-2 text-2xl font-semibold text-white">
                                        {filteredProducts.length}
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
                                        {mode === "add" ? "Add Product" : "Update Product"}
                                    </h2>
                                    <p className="mt-1 text-sm text-slate-400">
                                        {mode === "add"
                                            ? "Create a new product document."
                                            : "Edit the selected product document."}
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
                                {mode === "edit" ? (
                                    <div>
                                        <label className="mb-2 block text-sm font-medium text-slate-300">
                                            Product ID
                                        </label>
                                        <input
                                            type="text"
                                            value={form.id}
                                            disabled
                                            className="w-full cursor-not-allowed rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-400 outline-none"
                                        />
                                    </div>
                                ) : null}

                                <div>
                                    <label className="mb-2 block text-sm font-medium text-slate-300">
                                        Product Name
                                    </label>
                                    <div className="relative">
                                        <Package className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                                        <input
                                            type="text"
                                            value={form.name}
                                            onChange={(e) => onChange("name", e.target.value)}
                                            placeholder="Enter product name"
                                            className="w-full rounded-2xl border border-white/10 bg-black/30 px-10 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-400/30"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="mb-2 block text-sm font-medium text-slate-300">
                                        SKU
                                    </label>
                                    <div className="relative">
                                        <Barcode className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                                        <input
                                            type="text"
                                            value={form.sku}
                                            onChange={(e) => onChange("sku", e.target.value)}
                                            placeholder="Enter SKU"
                                            className="w-full rounded-2xl border border-white/10 bg-black/30 px-10 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-400/30"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="mb-2 block text-sm font-medium text-slate-300">
                                        Category
                                    </label>
                                    <div className="relative">
                                        <Tag className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                                        <input
                                            type="text"
                                            value={form.category}
                                            onChange={(e) => onChange("category", e.target.value)}
                                            placeholder="Enter category"
                                            className="w-full rounded-2xl border border-white/10 bg-black/30 px-10 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-400/30"
                                        />
                                    </div>
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div>
                                        <label className="mb-2 block text-sm font-medium text-slate-300">
                                            Price
                                        </label>
                                        <div className="relative">
                                            <DollarSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                                            <input
                                                type="text"
                                                value={form.price}
                                                onChange={(e) => onChange("price", e.target.value)}
                                                placeholder="0.00"
                                                className="w-full rounded-2xl border border-white/10 bg-black/30 px-10 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-400/30"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="mb-2 block text-sm font-medium text-slate-300">
                                            Stock
                                        </label>
                                        <div className="relative">
                                            <Boxes className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                                            <input
                                                type="text"
                                                value={form.stock}
                                                onChange={(e) => onChange("stock", e.target.value)}
                                                placeholder="0"
                                                className="w-full rounded-2xl border border-white/10 bg-black/30 px-10 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-400/30"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <label className="mb-2 block text-sm font-medium text-slate-300">
                                        Image URL
                                    </label>
                                    <div className="relative">
                                        <ImageIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                                        <input
                                            type="text"
                                            value={form.imageUrl}
                                            onChange={(e) => onChange("imageUrl", e.target.value)}
                                            placeholder="https://..."
                                            className="w-full rounded-2xl border border-white/10 bg-black/30 px-10 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-400/30"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="mb-2 block text-sm font-medium text-slate-300">
                                        Description
                                    </label>
                                    <div className="relative">
                                        <FileText className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-500" />
                                        <textarea
                                            value={form.description}
                                            onChange={(e) => onChange("description", e.target.value)}
                                            rows={4}
                                            placeholder="Product description"
                                            className="w-full rounded-2xl border border-white/10 bg-black/30 px-10 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-400/30"
                                        />
                                    </div>
                                </div>

                                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                                    <label className="flex cursor-pointer items-center justify-between gap-4">
                                        <div>
                                            <div className="text-sm font-medium text-white">Product Status</div>
                                            <div className="mt-1 text-xs text-slate-400">
                                                Control whether the product is active and visible.
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => onChange("active", !form.active)}
                                            className={cx(
                                                "inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold transition",
                                                form.active
                                                    ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-300"
                                                    : "border-rose-400/20 bg-rose-400/10 text-rose-300"
                                            )}
                                        >
                                            {form.active ? (
                                                <>
                                                    <CheckCircle2 className="h-4 w-4" />
                                                    Active
                                                </>
                                            ) : (
                                                <>
                                                    <Ban className="h-4 w-4" />
                                                    Inactive
                                                </>
                                            )}
                                        </button>
                                    </label>
                                </div>

                                {form.imageUrl.trim() ? (
                                    <div className="overflow-hidden rounded-2xl border border-white/10 bg-black/20 p-3">
                                        <div className="mb-3 text-xs font-medium uppercase tracking-[0.18em] text-slate-500">
                                            Image Preview
                                        </div>
                                        <div className="relative h-44 overflow-hidden rounded-2xl border border-white/10 bg-black/30">
                                            <Image
                                                src={form.imageUrl}
                                                alt="Preview"
                                                fill
                                                className="object-cover"
                                                unoptimized
                                            />
                                        </div>
                                    </div>
                                ) : null}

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
                                                {submitting ? "Creating..." : "Add Product"}
                                            </>
                                        ) : (
                                            <>
                                                <Save className="h-4 w-4" />
                                                {submitting ? "Updating..." : "Update Product"}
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
                                    <h2 className="text-lg font-semibold text-white">All Products</h2>
                                    <p className="mt-1 text-sm text-slate-400">
                                        Search by name, SKU, category, status, or price.
                                    </p>
                                </div>

                                <div className="flex w-full max-w-md items-center gap-2 rounded-2xl border border-white/10 bg-black/30 px-3 py-3">
                                    <Search className="h-4 w-4 text-slate-500" />
                                    <input
                                        type="text"
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder="Search products..."
                                        className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
                                    />
                                </div>
                            </div>

                            <div className="mt-5 overflow-hidden rounded-3xl border border-white/10">
                                <div className="overflow-x-auto">
                                    <table className="min-w-full text-left text-sm">
                                        <thead className="bg-white/5 text-slate-300">
                                        <tr>
                                            <th className="px-4 py-4 font-medium">Product</th>
                                            <th className="px-4 py-4 font-medium">SKU</th>
                                            <th className="px-4 py-4 font-medium">Category</th>
                                            <th className="px-4 py-4 font-medium">Price</th>
                                            <th className="px-4 py-4 font-medium">Status</th>
                                            <th className="px-4 py-4 font-medium">Actions</th>
                                        </tr>
                                        </thead>

                                        <tbody>
                                        {loading ? (
                                            <tr>
                                                <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                                                    Loading products...
                                                </td>
                                            </tr>
                                        ) : filteredProducts.length === 0 ? (
                                            <tr>
                                                <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                                                    No products found.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredProducts.map((product) => (
                                                <tr
                                                    key={product.id}
                                                    className="border-t border-white/10 bg-transparent transition hover:bg-white/[0.03]"
                                                >
                                                    <td className="px-4 py-4">
                                                        <div className="flex items-center gap-3">
                                                            <div className="relative h-12 w-12 overflow-hidden rounded-2xl border border-white/10 bg-white/10">
                                                                {product.imageUrl ? (
                                                                    <Image
                                                                        src={product.imageUrl}
                                                                        alt={product.name || "Product"}
                                                                        fill
                                                                        className="object-cover"
                                                                        unoptimized
                                                                    />
                                                                ) : (
                                                                    <div className="grid h-full w-full place-items-center text-slate-500">
                                                                        <Package className="h-5 w-5" />
                                                                    </div>
                                                                )}
                                                            </div>

                                                            <div>
                                                                <div className="font-medium text-white">
                                                                    {product.name || "Unnamed Product"}
                                                                </div>
                                                                <div className="text-xs text-slate-500">
                                                                    Stock: {product.stock ?? 0}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>

                                                    <td className="px-4 py-4 text-slate-300">
                                                        {product.sku || "-"}
                                                    </td>

                                                    <td className="px-4 py-4 text-slate-300">
                                                        {product.category || "-"}
                                                    </td>

                                                    <td className="px-4 py-4 text-slate-300">
                                                        {money(product.price)}
                                                    </td>

                                                    <td className="px-4 py-4">
                              <span
                                  className={cx(
                                      "inline-flex rounded-full border px-3 py-1 text-xs font-semibold",
                                      statusBadge(product.active)
                                  )}
                              >
                                {product.active ? "Active" : "Inactive"}
                              </span>
                                                    </td>

                                                    <td className="px-4 py-4">
                                                        <div className="flex flex-wrap gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={() => fillFormFromProduct(product)}
                                                                className="inline-flex items-center gap-2 rounded-xl border border-amber-400/20 bg-amber-400/10 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-400/15"
                                                            >
                                                                <Pencil className="h-3.5 w-3.5" />
                                                                Edit
                                                            </button>

                                                            <button
                                                                type="button"
                                                                onClick={() => void handleDelete(product)}
                                                                disabled={deletingId === product.id}
                                                                className="inline-flex items-center gap-2 rounded-xl border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-400/15 disabled:cursor-not-allowed disabled:opacity-60"
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                                {deletingId === product.id ? "Deleting..." : "Delete"}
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