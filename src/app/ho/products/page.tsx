"use client";

import * as React from "react";

import ProtectedRoute from "@/components/ProtectedRoute";
import {
    addProduct,
    deleteProduct,
    listProducts,
    updateProduct,
} from "@/services/products.service";
import type { Product } from "@/types";

import { AnimatePresence, motion } from "framer-motion";
import {
    BadgeCheck,
    Boxes,
    CheckCircle2,
    ChevronDown,
    Image as ImageIcon,
    Info,
    Loader2,
    Package,
    Plus,
    RefreshCw,
    Search,
    Sparkles,
    Tag,
    Trash2,
    TriangleAlert,
    X,
    Link as LinkIcon,
    ScanBarcode,
    Wallet,
    Pencil,
    Save,
    Ban,
} from "lucide-react";

function money(n: number) {
    return `LKR ${Number(n || 0).toFixed(2)}`;
}

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function isFinitePositiveOrZero(n: number) {
    return Number.isFinite(n) && n >= 0;
}

function isDataImage(v: string) {
    return /^data:image\/[a-zA-Z0-9.+-]+;base64,/.test(v);
}

function isHttpUrl(v: string) {
    try {
        const u = new URL(v);
        return u.protocol === "http:" || u.protocol === "https:";
    } catch {
        return false;
    }
}

function initials(name?: string) {
    const parts = (name || "").trim().split(/\s+/).filter(Boolean);
    const a = parts[0]?.[0] ?? "P";
    const b = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? "" : "";
    return (a + b).toUpperCase();
}

function normalizeAvatar64Output(raw: any): string {
    if (typeof raw === "string") return raw;

    if (raw && typeof raw === "object") {
        const pick =
            (typeof raw.dataUrl === "string" && raw.dataUrl) ||
            (typeof raw.dataURI === "string" && raw.dataURI) ||
            (typeof raw.uri === "string" && raw.uri) ||
            (typeof raw.url === "string" && raw.url) ||
            (typeof raw.webp === "string" && raw.webp) ||
            (typeof raw.base64 === "string" && raw.base64) ||
            null;

        if (pick) return pick;
    }

    console.error("avatar64 returned unexpected value:", raw);
    throw new Error("Image conversion failed (unexpected avatar64 output).");
}

async function fileToWebpDataUrl(file: File, opts?: { size?: number; quality?: number }) {
    const size = opts?.size ?? 256;
    const quality = opts?.quality ?? 0.82;

    const Avatar64: any = await import("avatar64");

    let raw: any;

    if (typeof Avatar64.fileToWebpBase64 === "function") {
        raw = await Avatar64.fileToWebpBase64(file, { size, quality });
    } else if (typeof Avatar64.fileToBase64Webp === "function") {
        raw = await Avatar64.fileToBase64Webp(file, { size, quality });
    } else if (typeof Avatar64.toWebpBase64 === "function") {
        raw = await Avatar64.toWebpBase64(file, { size, quality });
    } else if (Avatar64.default && typeof Avatar64.default === "function") {
        raw = await Avatar64.default(file, { size, quality });
    } else {
        throw new Error("avatar64 export not found. Check installed avatar64 version/exports.");
    }

    const out = normalizeAvatar64Output(raw);
    return out.startsWith("data:image/") ? out : `data:image/webp;base64,${out}`;
}

/* ------------------------------ premium atoms ------------------------------ */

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

function Badge({
                   children,
                   tone = "neutral",
                   icon: Icon,
               }: {
    children: React.ReactNode;
    tone?: "neutral" | "info" | "ok" | "warn" | "bad";
    icon?: any;
}) {
    const cls =
        tone === "ok"
            ? "border-emerald-300/20 bg-emerald-500/10 text-emerald-100"
            : tone === "warn"
                ? "border-amber-300/20 bg-amber-500/10 text-amber-100"
                : tone === "bad"
                    ? "border-rose-300/20 bg-rose-500/10 text-rose-100"
                    : tone === "info"
                        ? "border-cyan-300/20 bg-cyan-500/10 text-cyan-100"
                        : "border-white/10 bg-white/5 text-white/85";

    return (
        <span className={cx("inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold", cls)}>
            {Icon ? <Icon className="h-3.5 w-3.5 opacity-90" /> : null}
            {children}
        </span>
    );
}

function Input({
                   icon: Icon,
                   ...props
               }: React.InputHTMLAttributes<HTMLInputElement> & { icon?: any }) {
    return (
        <div className="relative">
            {Icon ? <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" /> : null}
            <input
                {...props}
                className={cx(
                    "w-full rounded-2xl border px-4 py-2.5 text-sm text-white/90 outline-none",
                    "border-white/10 bg-white/[0.04] placeholder:text-white/35",
                    "focus:border-white/20 focus:bg-white/[0.06]",
                    "transition-colors motion-reduce:transition-none",
                    Icon ? "pl-10" : "",
                    props.className
                )}
            />
        </div>
    );
}

function Field({
                   label,
                   hint,
                   error,
                   required,
                   children,
               }: {
    label: string;
    hint?: string;
    error?: string | null;
    required?: boolean;
    children: React.ReactNode;
}) {
    return (
        <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-3">
                <label className="text-sm font-medium text-white/85">
                    {label} {required ? <span className="text-rose-200/90">*</span> : null}
                </label>
                {error ? <span className="text-xs font-medium text-rose-200">{error}</span> : null}
            </div>
            {children}
            {hint ? <div className="text-xs text-white/50">{hint}</div> : null}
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
    icon?: any;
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

function PrimaryButton({
                           children,
                           disabled,
                           className,
                       }: {
    children: React.ReactNode;
    disabled?: boolean;
    className?: string;
}) {
    return (
        <button
            type="submit"
            disabled={disabled}
            className={cx(
                "group relative inline-flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl px-4 py-3 text-sm font-semibold",
                "bg-white text-black hover:bg-white/90",
                "disabled:cursor-not-allowed disabled:opacity-60",
                "transition motion-reduce:transition-none",
                className
            )}
        >
            <span className="pointer-events-none absolute inset-0 bg-gradient-to-r from-cyan-400/0 via-cyan-400/10 to-indigo-400/0 opacity-0 transition-opacity group-hover:opacity-100" />
            <span className="relative">{children}</span>
        </button>
    );
}

function Notice({
                    tone,
                    message,
                    onClose,
                }: {
    tone: "error" | "success" | "info";
    message: string;
    onClose?: () => void;
}) {
    const styles =
        tone === "success"
            ? "border-emerald-300/20 bg-emerald-500/10 text-emerald-50"
            : tone === "error"
                ? "border-rose-300/20 bg-rose-500/10 text-rose-50"
                : "border-white/10 bg-white/[0.06] text-white/90";

    const Icon = tone === "success" ? CheckCircle2 : tone === "error" ? TriangleAlert : Info;

    return (
        <motion.div
            initial={{ opacity: 0, y: -8, filter: "blur(10px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -8, filter: "blur(10px)" }}
            transition={{ duration: 0.22 }}
            className={cx("rounded-3xl border p-4 shadow-[0_30px_90px_-55px_rgba(0,0,0,0.9)] backdrop-blur-2xl", styles)}
            role="status"
            aria-live="polite"
        >
            <div className="flex items-start gap-3">
                <div className="mt-0.5 grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-white/[0.04]">
                    <Icon className="h-5 w-5 opacity-90" />
                </div>
                <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold">Notice</div>
                    <div className="mt-1 text-sm opacity-85">{message}</div>
                </div>
                {onClose ? (
                    <button
                        type="button"
                        onClick={onClose}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-white/80 hover:bg-white/[0.08]"
                        aria-label="Close"
                    >
                        <X className="h-4 w-4" />
                    </button>
                ) : null}
            </div>
        </motion.div>
    );
}

export default function HoProductsPage() {
    const mountedRef = React.useRef(true);

    const [loading, setLoading] = React.useState(true);
    const [refreshing, setRefreshing] = React.useState(false);
    const [submitting, setSubmitting] = React.useState(false);
    const [deletingId, setDeletingId] = React.useState<string | null>(null);

    const [error, setError] = React.useState<string | null>(null);
    const [success, setSuccess] = React.useState<string | null>(null);

    const [products, setProducts] = React.useState<Product[]>([]);

    const [editingId, setEditingId] = React.useState<string | null>(null);

    const [name, setName] = React.useState("");
    const [sku, setSku] = React.useState("");
    const [category, setCategory] = React.useState("");
    const [price, setPrice] = React.useState<string>("");
    const [imageUrl, setImageUrl] = React.useState<string>("");
    const [active, setActive] = React.useState(true);

    const fileRef = React.useRef<HTMLInputElement | null>(null);
    const [imageBusy, setImageBusy] = React.useState(false);

    const [q, setQ] = React.useState("");

    const [touched, setTouched] = React.useState({
        name: false,
        sku: false,
        category: false,
        price: false,
        imageUrl: false,
    });

    const isEditMode = Boolean(editingId);

    const resetNotices = React.useCallback(() => {
        setError(null);
        setSuccess(null);
    }, []);

    const safeSet = React.useCallback((fn: () => void) => {
        if (!mountedRef.current) return;
        fn();
    }, []);

    const resetForm = React.useCallback(() => {
        setEditingId(null);
        setName("");
        setSku("");
        setCategory("");
        setPrice("");
        setImageUrl("");
        setActive(true);
        setTouched({
            name: false,
            sku: false,
            category: false,
            price: false,
            imageUrl: false,
        });
    }, []);

    const load = React.useCallback(
        async (mode: "initial" | "refresh" = "refresh") => {
            safeSet(() => {
                if (mode === "initial") setLoading(true);
                if (mode === "refresh") setRefreshing(true);
                setError(null);
            });

            try {
                const list = await listProducts();
                safeSet(() => setProducts(list));
            } catch (e: any) {
                safeSet(() => setError(e?.message ?? "Failed to load products."));
            } finally {
                safeSet(() => {
                    if (mode === "initial") setLoading(false);
                    if (mode === "refresh") setRefreshing(false);
                });
            }
        },
        [safeSet]
    );

    React.useEffect(() => {
        mountedRef.current = true;
        void load("initial");
        return () => {
            mountedRef.current = false;
        };
    }, [load]);

    const onRefresh = React.useCallback(async () => {
        resetNotices();
        await load("refresh");
        safeSet(() => {
            setSuccess("Updated product list.");
            window.setTimeout(() => {
                if (mountedRef.current) setSuccess(null);
            }, 1600);
        });
    }, [load, resetNotices, safeSet]);

    const p = Number(price);

    const nameErr =
        touched.name && !name.trim()
            ? "Product name is required."
            : touched.name && name.trim().length < 2
                ? "Enter a valid name."
                : null;

    const skuErr =
        touched.sku && !sku.trim()
            ? "SKU is required."
            : touched.sku && sku.trim().length < 2
                ? "Enter a valid SKU."
                : null;

    const categoryErr =
        touched.category && !category.trim()
            ? "Category is required."
            : touched.category && category.trim().length < 2
                ? "Enter a valid category."
                : null;

    const priceErr =
        touched.price && !String(price).trim()
            ? "Price is required."
            : touched.price && !isFinitePositiveOrZero(p)
                ? "Price must be a valid number."
                : null;

    const imageUrlErr =
        touched.imageUrl && imageUrl.trim()
            ? isDataImage(imageUrl.trim()) || isHttpUrl(imageUrl.trim())
                ? null
                : "Image must be an uploaded image or a valid http(s) URL."
            : null;

    const hasFieldErrors = Boolean(nameErr || skuErr || categoryErr || priceErr || imageUrlErr);

    async function handlePickImage(file: File) {
        if (!file.type.startsWith("image/")) {
            setError("Please select an image file.");
            return;
        }

        setError(null);
        setImageBusy(true);

        try {
            const dataUrl = await fileToWebpDataUrl(file, { size: 256, quality: 0.82 });
            safeSet(() => {
                setImageUrl(dataUrl);
                setTouched((t) => ({ ...t, imageUrl: true }));
                setSuccess("Image added (compressed to WebP).");
            });

            window.setTimeout(() => {
                if (mountedRef.current) setSuccess(null);
            }, 1400);
        } catch (e: any) {
            safeSet(() => setError(e?.message ?? "Failed to convert image."));
        } finally {
            safeSet(() => setImageBusy(false));
        }
    }

    function startEdit(prod: Product) {
        resetNotices();
        setEditingId(String(prod.id ?? ""));
        setName(prod.name ?? "");
        setSku(prod.sku ?? "");
        setCategory(prod.category ?? "");
        setPrice(String(prod.price ?? ""));
        setImageUrl(prod.imageUrl ?? "");
        setActive(Boolean(prod.active));
        setTouched({
            name: false,
            sku: false,
            category: false,
            price: false,
            imageUrl: false,
        });
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function cancelEdit() {
        resetForm();
        setSuccess("Edit cancelled.");
        window.setTimeout(() => {
            if (mountedRef.current) setSuccess(null);
        }, 1400);
    }

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        resetNotices();

        setTouched({ name: true, sku: true, category: true, price: true, imageUrl: true });

        if (!name.trim() || !sku.trim() || !category.trim()) {
            setError("Please fill all required fields.");
            return;
        }
        if (!isFinitePositiveOrZero(p)) {
            setError("Price must be a valid number.");
            return;
        }

        const trimmedImage = imageUrl.trim();
        if (trimmedImage && !(isDataImage(trimmedImage) || isHttpUrl(trimmedImage))) {
            setError("Image must be an uploaded image or a valid http(s) URL.");
            return;
        }

        setSubmitting(true);
        try {
            const payload: any = {
                name: name.trim(),
                sku: sku.trim(),
                category: category.trim(),
                price: p,
                active,
                imageUrl: trimmedImage || undefined,
            };

            if (isEditMode && editingId) {
                await updateProduct(editingId, payload);
                safeSet(() => setSuccess("Product updated successfully."));
            } else {
                await addProduct(payload);
                safeSet(() => setSuccess("Product added successfully."));
            }

            resetForm();
            await load("refresh");
        } catch (e: any) {
            const msg = String(e?.message ?? (isEditMode ? "Failed to update product." : "Failed to add product."));
            if (msg.toLowerCase().includes("unsupported field value") && msg.toLowerCase().includes("undefined")) {
                setError(
                    "Firestore rejected an undefined field. Make sure optional fields are empty or a valid value."
                );
            } else {
                setError(msg);
            }
        } finally {
            setSubmitting(false);
        }
    };

    async function handleDelete(prod: Product) {
        const id = String(prod.id ?? "");
        if (!id) return;

        const ok = window.confirm(`Delete "${prod.name}"? This cannot be undone.`);
        if (!ok) return;

        resetNotices();
        setDeletingId(id);

        try {
            await deleteProduct(id);
            if (editingId === id) resetForm();
            setSuccess("Product deleted successfully.");
            await load("refresh");
        } catch (e: any) {
            setError(e?.message ?? "Failed to delete product.");
        } finally {
            setDeletingId(null);
        }
    }

    const filteredProducts = React.useMemo(() => {
        const query = q.trim().toLowerCase();
        if (!query) return products;
        return products.filter((prod) => {
            const hay = `${prod.name ?? ""} ${prod.sku ?? ""} ${prod.category ?? ""}`.toLowerCase();
            return hay.includes(query);
        });
    }, [products, q]);

    return (
        <ProtectedRoute allowRoles={["ho"]}>
            <div className="relative mx-auto w-full max-w-6xl space-y-6">
                <div className="pointer-events-none absolute inset-x-0 -top-10 -z-10 mx-auto h-80 max-w-6xl">
                    <div className="absolute left-1/2 top-0 h-72 w-72 -translate-x-1/2 rounded-full bg-cyan-500/10 blur-3xl" />
                    <div className="absolute right-8 top-12 h-72 w-72 rounded-full bg-indigo-500/10 blur-3xl" />
                </div>

                <motion.section
                    initial={{ opacity: 0, y: 10, filter: "blur(12px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    transition={{ duration: 0.35 }}
                    className="space-y-4"
                >
                    <div className="flex flex-wrap items-end justify-between gap-3">
                        <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                                <Badge icon={BadgeCheck}>Head Office</Badge>
                                <Badge tone="info" icon={Sparkles}>Product Catalog</Badge>
                                <Badge icon={Boxes}>Inventory-ready</Badge>
                            </div>

                            <div className="flex items-center gap-3">
                                <span className="grid h-11 w-11 place-items-center rounded-3xl border border-white/12 bg-white/[0.06] text-white/90">
                                    <Package className="h-5 w-5" />
                                </span>
                                <div>
                                    <h1 className="text-2xl font-semibold text-white sm:text-3xl">Product Management</h1>
                                    <p className="mt-1 text-sm text-white/70">
                                        Add, update, and delete products available to customers.
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            <Badge>
                                Total products: <span className="ml-1 text-white">{loading ? "…" : products.length}</span>
                            </Badge>
                            <PillButton
                                onClick={onRefresh}
                                disabled={loading || refreshing}
                                icon={refreshing ? Loader2 : RefreshCw}
                            >
                                {refreshing ? "Refreshing…" : "Refresh"}
                            </PillButton>
                        </div>
                    </div>
                </motion.section>

                <AnimatePresence>
                    {error ? <Notice key="err" tone="error" message={error} onClose={() => setError(null)} /> : null}
                    {success ? <Notice key="ok" tone="success" message={success} onClose={() => setSuccess(null)} /> : null}
                </AnimatePresence>

                <div className="grid gap-6 lg:grid-cols-3">
                    <motion.div
                        initial={{ opacity: 0, y: 12, filter: "blur(12px)" }}
                        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                        transition={{ duration: 0.28 }}
                        className="lg:col-span-1"
                    >
                        <GlassCard className="p-5 sm:p-6" tone="strong">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h2 className="text-lg font-semibold text-white">
                                        {isEditMode ? "Update product" : "Add product"}
                                    </h2>
                                    <p className="mt-1 text-sm text-white/70">
                                        {isEditMode
                                            ? "Edit selected product details and save changes."
                                            : "Fill the details below to create a new product."}
                                    </p>
                                </div>
                                <Badge icon={isEditMode ? Pencil : BadgeCheck}>
                                    {isEditMode ? "Edit mode" : "HO"}
                                </Badge>
                            </div>

                            <form onSubmit={submit} className="mt-5 space-y-4">
                                <Field label="Name" required error={nameErr}>
                                    <Input
                                        icon={Package}
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                                        placeholder="e.g., Milo 400g"
                                        className={cx(nameErr && "border-rose-300/30")}
                                    />
                                </Field>

                                <Field label="SKU" required error={skuErr}>
                                    <Input
                                        icon={ScanBarcode}
                                        value={sku}
                                        onChange={(e) => setSku(e.target.value)}
                                        onBlur={() => setTouched((t) => ({ ...t, sku: true }))}
                                        placeholder="e.g., MILO-400"
                                        className={cx(skuErr && "border-rose-300/30")}
                                    />
                                </Field>

                                <Field label="Category" required error={categoryErr}>
                                    <Input
                                        icon={Tag}
                                        value={category}
                                        onChange={(e) => setCategory(e.target.value)}
                                        onBlur={() => setTouched((t) => ({ ...t, category: true }))}
                                        placeholder="e.g., Beverages"
                                        className={cx(categoryErr && "border-rose-300/30")}
                                    />
                                </Field>

                                <Field label="Price (LKR)" required error={priceErr}>
                                    <Input
                                        icon={Wallet}
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        inputMode="decimal"
                                        value={price}
                                        onChange={(e) => setPrice(e.target.value)}
                                        onBlur={() => setTouched((t) => ({ ...t, price: true }))}
                                        placeholder="0.00"
                                        className={cx(priceErr && "border-rose-300/30")}
                                    />
                                </Field>

                                <Field
                                    label="Product image"
                                    hint="Upload is converted to WebP base64 and stored in Firestore."
                                    error={imageUrlErr}
                                >
                                    <div className="rounded-3xl border border-white/10 bg-white/[0.05] p-4">
                                        <div className="flex items-center gap-4">
                                            <div className="relative h-16 w-16 overflow-hidden rounded-3xl border border-white/10 bg-black/20">
                                                {imageUrl ? (
                                                    <img src={imageUrl} alt="Preview" className="h-full w-full object-cover" />
                                                ) : (
                                                    <div className="grid h-full w-full place-items-center text-xs font-semibold text-white/70">
                                                        <ImageIcon className="h-5 w-5" />
                                                    </div>
                                                )}

                                                {imageBusy ? (
                                                    <div className="absolute inset-0 grid place-items-center bg-black/40">
                                                        <Loader2 className="h-5 w-5 animate-spin text-white/90 motion-reduce:animate-none" />
                                                    </div>
                                                ) : null}
                                            </div>

                                            <div className="flex-1">
                                                <div className="text-sm font-semibold text-white">Upload image</div>
                                                <div className="mt-1 text-xs text-white/60">Choose an image to compress client-side.</div>

                                                <div className="mt-3 flex flex-wrap gap-2">
                                                    <input
                                                        ref={fileRef}
                                                        type="file"
                                                        accept="image/*"
                                                        className="hidden"
                                                        onChange={(e) => {
                                                            const f = e.currentTarget.files?.[0];
                                                            if (!f) return;
                                                            void handlePickImage(f);
                                                            e.currentTarget.value = "";
                                                        }}
                                                    />

                                                    <PillButton
                                                        onClick={() => fileRef.current?.click()}
                                                        disabled={submitting || imageBusy}
                                                        icon={ImageIcon}
                                                    >
                                                        Choose image
                                                    </PillButton>

                                                    {imageUrl ? (
                                                        <PillButton
                                                            onClick={() => setImageUrl("")}
                                                            disabled={submitting || imageBusy}
                                                            icon={Trash2}
                                                            className="border-rose-300/20 bg-rose-500/10 text-rose-50 hover:bg-rose-500/20"
                                                        >
                                                            Remove
                                                        </PillButton>
                                                    ) : null}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="mt-4">
                                            <div className="flex items-center justify-between gap-3">
                                                <div className="text-sm font-medium text-white/85">Or external image URL</div>
                                                <Badge icon={LinkIcon}>http(s)</Badge>
                                            </div>

                                            <div className="mt-2">
                                                <Input
                                                    icon={LinkIcon}
                                                    value={isDataImage(imageUrl) ? "" : imageUrl}
                                                    onChange={(e) => setImageUrl(e.target.value)}
                                                    onBlur={() => setTouched((t) => ({ ...t, imageUrl: true }))}
                                                    placeholder="https://..."
                                                    disabled={imageBusy || submitting}
                                                    className={cx(imageUrlErr && "border-rose-300/30")}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </Field>

                                <div className="flex items-center justify-between gap-3 rounded-3xl border border-white/10 bg-white/[0.05] px-4 py-3">
                                    <div>
                                        <div className="text-sm font-semibold text-white">Active</div>
                                        <div className="text-xs text-white/60">Only active products are shown to customers.</div>
                                    </div>

                                    <label className="inline-flex cursor-pointer items-center gap-2">
                                        <input
                                            id="active"
                                            type="checkbox"
                                            className="h-4 w-4 accent-cyan-300"
                                            checked={active}
                                            onChange={(e) => setActive(e.target.checked)}
                                        />
                                        <span className="text-sm text-white/85">{active ? "Enabled" : "Disabled"}</span>
                                    </label>
                                </div>

                                <PrimaryButton disabled={submitting || hasFieldErrors || imageBusy}>
                                    {submitting ? (
                                        <>
                                            <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                                            {isEditMode ? "Updating…" : "Saving…"}
                                        </>
                                    ) : isEditMode ? (
                                        <>
                                            <Save className="h-4 w-4" />
                                            Update product
                                        </>
                                    ) : (
                                        <>
                                            <Plus className="h-4 w-4" />
                                            Add product
                                        </>
                                    )}
                                </PrimaryButton>

                                {isEditMode ? (
                                    <PillButton onClick={cancelEdit} icon={Ban} className="w-full justify-center">
                                        Cancel edit
                                    </PillButton>
                                ) : null}
                            </form>
                        </GlassCard>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, y: 12, filter: "blur(12px)" }}
                        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                        transition={{ duration: 0.28 }}
                        className="lg:col-span-2"
                    >
                        <GlassCard className="overflow-hidden" tone="strong">
                            <div className="flex flex-col gap-3 border-b border-white/10 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                                <div>
                                    <h2 className="text-lg font-semibold text-white">Products</h2>
                                    <p className="mt-1 text-sm text-white/70">
                                        Showing <span className="font-semibold text-white">{loading ? "…" : filteredProducts.length}</span> products.
                                    </p>
                                </div>

                                <div className="flex items-center gap-2">
                                    <div className="min-w-[220px]">
                                        <Input
                                            icon={Search}
                                            value={q}
                                            onChange={(e) => setQ(e.target.value)}
                                            placeholder="Search products…"
                                            disabled={loading}
                                        />
                                    </div>
                                    <PillButton onClick={onRefresh} disabled={loading || refreshing} icon={refreshing ? Loader2 : RefreshCw}>
                                        {refreshing ? "Refreshing…" : "Refresh"}
                                    </PillButton>
                                </div>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[1180px] text-sm">
                                    <thead className="sticky top-0 z-10 bg-black/40 backdrop-blur">
                                    <tr className="text-left text-white/70">
                                        <th className="px-5 py-3 font-semibold">Image</th>
                                        <th className="px-5 py-3 font-semibold">Name</th>
                                        <th className="px-5 py-3 font-semibold">SKU</th>
                                        <th className="px-5 py-3 font-semibold">Category</th>
                                        <th className="px-5 py-3 font-semibold">Price</th>
                                        <th className="px-5 py-3 font-semibold">Active</th>
                                        <th className="px-5 py-3 font-semibold">Actions</th>
                                    </tr>
                                    </thead>

                                    <tbody className="divide-y divide-white/10">
                                    {loading ? (
                                        Array.from({ length: 6 }).map((_, i) => (
                                            <tr key={i} className="hover:bg-white/5">
                                                <td className="px-5 py-4"><div className="h-11 w-11 animate-pulse rounded-3xl bg-white/10" /></td>
                                                <td className="px-5 py-4"><div className="h-4 w-44 animate-pulse rounded bg-white/10" /></td>
                                                <td className="px-5 py-4"><div className="h-4 w-28 animate-pulse rounded bg-white/10" /></td>
                                                <td className="px-5 py-4"><div className="h-4 w-32 animate-pulse rounded bg-white/10" /></td>
                                                <td className="px-5 py-4"><div className="h-4 w-24 animate-pulse rounded bg-white/10" /></td>
                                                <td className="px-5 py-4"><div className="h-4 w-16 animate-pulse rounded bg-white/10" /></td>
                                                <td className="px-5 py-4"><div className="h-10 w-40 animate-pulse rounded bg-white/10" /></td>
                                            </tr>
                                        ))
                                    ) : filteredProducts.length ? (
                                        filteredProducts.map((prod, idx) => {
                                            const rowEditing = editingId === prod.id;
                                            const rowDeleting = deletingId === prod.id;

                                            return (
                                                <motion.tr
                                                    key={prod.id}
                                                    initial={{ opacity: 0, y: 6 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    transition={{ duration: 0.18, delay: Math.min(idx * 0.02, 0.18) }}
                                                    className={cx(
                                                        "hover:bg-white/[0.05]",
                                                        rowEditing && "bg-cyan-500/[0.08]"
                                                    )}
                                                >
                                                    <td className="px-5 py-3">
                                                        <div className="h-11 w-11 overflow-hidden rounded-3xl border border-white/10 bg-white/5">
                                                            {prod.imageUrl ? (
                                                                <img src={prod.imageUrl} alt={prod.name} className="h-full w-full object-cover" />
                                                            ) : (
                                                                <div className="grid h-full w-full place-items-center text-[11px] font-semibold text-white/70">
                                                                    {initials(prod.name)}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-3">
                                                        <div className="font-semibold text-white">{prod.name}</div>
                                                        <div className="mt-0.5 text-xs text-white/50">{prod.id}</div>
                                                    </td>
                                                    <td className="px-5 py-3 text-white/75">{prod.sku}</td>
                                                    <td className="px-5 py-3 text-white/75">{prod.category}</td>
                                                    <td className="px-5 py-3 text-white/80">{money(prod.price)}</td>
                                                    <td className="px-5 py-3">
                                                        <Badge
                                                            tone={prod.active ? "ok" : "bad"}
                                                            icon={prod.active ? CheckCircle2 : TriangleAlert}
                                                        >
                                                            {prod.active ? "Yes" : "No"}
                                                        </Badge>
                                                    </td>
                                                    <td className="px-5 py-3">
                                                        <div className="flex items-center gap-2">
                                                            <PillButton
                                                                onClick={() => startEdit(prod)}
                                                                icon={Pencil}
                                                                disabled={rowDeleting}
                                                                className="border-cyan-300/20 bg-cyan-500/10 text-cyan-100 hover:bg-cyan-500/20"
                                                            >
                                                                Edit
                                                            </PillButton>

                                                            <PillButton
                                                                onClick={() => void handleDelete(prod)}
                                                                icon={rowDeleting ? Loader2 : Trash2}
                                                                disabled={rowDeleting}
                                                                className="border-rose-300/20 bg-rose-500/10 text-rose-50 hover:bg-rose-500/20"
                                                            >
                                                                {rowDeleting ? "Deleting…" : "Delete"}
                                                            </PillButton>
                                                        </div>
                                                    </td>
                                                </motion.tr>
                                            );
                                        })
                                    ) : (
                                        <tr>
                                            <td colSpan={7} className="px-5 py-10 text-center">
                                                <div className="mx-auto max-w-md">
                                                    <Badge icon={Package}>Empty</Badge>
                                                    <div className="mt-3 text-base font-semibold text-white">No products found</div>
                                                    <div className="mt-1 text-sm text-white/70">
                                                        Add your first product using the form on the left.
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                    </tbody>
                                </table>
                            </div>

                            <div className="border-t border-white/10 p-4 text-xs text-white/45">
                                Tip: Click Edit to load a product into the form. Use Delete to permanently remove it.
                            </div>
                        </GlassCard>
                    </motion.div>
                </div>
            </div>
        </ProtectedRoute>
    );
}