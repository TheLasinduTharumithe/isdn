// src/services/products.service.ts

import { db } from "@/lib/firebase";
import {
    addDoc,
    collection,
    deleteDoc,
    getDoc,
    getDocs,
    doc,
    query,
    where,
    orderBy,
    serverTimestamp,
    updateDoc,
    limit,
    type DocumentData,
    type QueryConstraint,
    type QueryDocumentSnapshot,
    type FieldValue,
    type Timestamp,
} from "firebase/firestore";
import type { Product } from "@/types";

const PRODUCTS_COL = "products";

/* =========================================================
   Local types
========================================================= */

type FirestoreTimestampLike = Timestamp | FieldValue | Date | null | undefined;

type FirestoreProduct = Omit<Product, "id" | "createdAt" | "updatedAt"> & {
    createdAt?: FirestoreTimestampLike;
    updatedAt?: FirestoreTimestampLike;
};

export type CreateProductInput = Omit<Product, "id" | "createdAt" | "updatedAt">;

export type UpdateProductInput = Partial<
    Omit<Product, "id" | "createdAt" | "updatedAt">
>;

/* =========================================================
   Helpers
========================================================= */

/** Firestore does NOT allow undefined values anywhere in writes. */
function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
    return Object.fromEntries(
        Object.entries(obj).filter(([, value]) => value !== undefined)
    ) as T;
}

function toMillis(value: unknown): number {
    if (!value) return 0;
    if (typeof value === "number") return value;

    if (
        typeof value === "object" &&
        value !== null &&
        "toMillis" in value &&
        typeof (value as { toMillis?: unknown }).toMillis === "function"
    ) {
        return Number((value as { toMillis: () => number }).toMillis());
    }

    if (
        typeof value === "object" &&
        value !== null &&
        "seconds" in value &&
        typeof (value as { seconds?: unknown }).seconds === "number"
    ) {
        return Number((value as { seconds: number }).seconds) * 1000;
    }

    if (value instanceof Date) return value.getTime();

    return 0;
}

function isIndexError(error: unknown) {
    const message =
        error instanceof Error ? error.message : String(error ?? "");
    const code =
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        typeof (error as { code?: unknown }).code === "string"
            ? String((error as { code: string }).code)
            : "";

    return (
        code === "failed-precondition" ||
        /requires an index/i.test(message) ||
        /FAILED_PRECONDITION/i.test(message)
    );
}

function normalizeNumber(value: unknown, fallback = 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizeString(value: unknown) {
    const text = String(value ?? "").trim();
    return text.length ? text : "";
}

function toProduct(d: QueryDocumentSnapshot<DocumentData>): Product {
    const raw = d.data() as Partial<FirestoreProduct> & { id?: string };

    return {
        id: d.id,
        name: normalizeString(raw.name),
        sku: normalizeString(raw.sku),
        category: normalizeString(raw.category) || undefined,
        price: normalizeNumber(raw.price, 0),
        active: Boolean(raw.active),
        stock:
            raw.stock === undefined ? undefined : normalizeNumber(raw.stock, 0),
        imageUrl: normalizeString(raw.imageUrl) || undefined,
        description: normalizeString(raw.description) || undefined,
        createdAt: raw.createdAt as Product["createdAt"],
        updatedAt: raw.updatedAt as Product["updatedAt"],
    };
}

function sortByCreatedDesc<T extends { createdAt?: unknown }>(list: T[]) {
    return [...list].sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
}

/* =========================================================
   Read methods
========================================================= */

/**
 * List all active products (for customers).
 */
export async function listActiveProducts(): Promise<Product[]> {
    const col = collection(db, PRODUCTS_COL);

    try {
        const q1 = query(col, where("active", "==", true), orderBy("createdAt", "desc"));
        const snaps = await getDocs(q1);
        return snaps.docs.map(toProduct);
    } catch (error: unknown) {
        if (!isIndexError(error)) throw error;

        const q2 = query(col, where("active", "==", true), limit(500));
        const snaps2 = await getDocs(q2);

        const list = snaps2.docs.map(toProduct);
        return sortByCreatedDesc(list);
    }
}

/**
 * List all products for admin/HO screens.
 */
export async function listProducts(options?: {
    active?: boolean;
    max?: number;
}): Promise<Product[]> {
    const col = collection(db, PRODUCTS_COL);
    const max = Math.min(Math.max(Number(options?.max ?? 300), 1), 1000);

    const constraints: QueryConstraint[] = [];
    if (typeof options?.active === "boolean") {
        constraints.push(where("active", "==", options.active));
    }

    try {
        const q1 = query(col, ...constraints, orderBy("createdAt", "desc"), limit(max));
        const snaps = await getDocs(q1);
        return snaps.docs.map(toProduct);
    } catch (error: unknown) {
        if (!isIndexError(error)) throw error;

        const q2 = query(col, ...constraints, limit(max));
        const snaps2 = await getDocs(q2);

        const list = snaps2.docs.map(toProduct);
        return sortByCreatedDesc(list);
    }
}

/**
 * Admin-friendly alias
 */
export async function getAllProducts(): Promise<Product[]> {
    return listProducts({ max: 1000 });
}

/**
 * Search products in memory for admin screen.
 */
export async function searchProducts(term: string): Promise<Product[]> {
    const all = await getAllProducts();
    const q = normalizeString(term).toLowerCase();

    if (!q) return all;

    return all.filter((product) => {
        const blob = [
            normalizeString(product.id),
            normalizeString(product.name),
            normalizeString(product.sku),
            normalizeString(product.category),
            normalizeString(product.description),
            normalizeString(product.imageUrl),
            String(product.price ?? ""),
            String(product.stock ?? ""),
            product.active ? "active" : "inactive",
        ]
            .join(" ")
            .toLowerCase();

        return blob.includes(q);
    });
}

/**
 * Get product by id (doc id).
 */
export async function getProductById(productId: string): Promise<Product | null> {
    const id = normalizeString(productId);
    if (!id) return null;

    const snap = await getDoc(doc(db, PRODUCTS_COL, id));
    if (!snap.exists()) return null;

    return toProduct(snap as QueryDocumentSnapshot<DocumentData>);
}

/* =========================================================
   Write methods
========================================================= */

/**
 * Add a product.
 */
export async function addProduct(input: CreateProductInput): Promise<Product> {
    const name = normalizeString(input.name);
    const sku = normalizeString(input.sku);
    const category = normalizeString(input.category);
    const description = normalizeString(input.description);
    const imageUrl = normalizeString(input.imageUrl);
    const price = normalizeNumber(input.price, 0);
    const stock =
        input.stock === undefined ? undefined : normalizeNumber(input.stock, 0);

    if (!name) throw new Error("Product name is required.");
    if (!sku) throw new Error("SKU is required.");
    if (!Number.isFinite(price) || price < 0) {
        throw new Error("Price must be a valid number (0 or more).");
    }
    if (stock !== undefined && (!Number.isFinite(stock) || stock < 0)) {
        throw new Error("Stock must be a valid number (0 or more).");
    }

    const payload: FirestoreProduct = stripUndefined({
        name,
        sku,
        category: category || undefined,
        price,
        stock,
        active: input.active ?? true,
        imageUrl: imageUrl || undefined,
        description: description || undefined,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    });

    const ref = await addDoc(collection(db, PRODUCTS_COL), payload as DocumentData);

    return {
        id: ref.id,
        name,
        sku,
        category: category || undefined,
        price,
        stock,
        active: input.active ?? true,
        imageUrl: imageUrl || undefined,
        description: description || undefined,
        createdAt: undefined,
        updatedAt: undefined,
    };
}

/**
 * Admin alias for add product.
 */
export async function addProductByAdmin(input: CreateProductInput): Promise<Product> {
    return addProduct(input);
}

/**
 * Update product.
 */
export async function updateProduct(
    productId: string,
    patch: UpdateProductInput
): Promise<void> {
    const id = normalizeString(productId);
    if (!id) throw new Error("Invalid productId.");

    const next: Record<string, unknown> = {};

    if ("name" in patch) {
        const value = normalizeString(patch.name);
        if (!value) throw new Error("Product name is required.");
        next.name = value;
    }

    if ("sku" in patch) {
        const value = normalizeString(patch.sku);
        if (!value) throw new Error("SKU is required.");
        next.sku = value;
    }

    if ("category" in patch) {
        next.category = normalizeString(patch.category) || undefined;
    }

    if ("description" in patch) {
        next.description = normalizeString(patch.description) || undefined;
    }

    if ("imageUrl" in patch) {
        next.imageUrl = normalizeString(patch.imageUrl) || undefined;
    }

    if ("price" in patch) {
        const price = normalizeNumber(patch.price, NaN);
        if (!Number.isFinite(price) || price < 0) {
            throw new Error("Price must be a valid number (0 or more).");
        }
        next.price = price;
    }

    if ("stock" in patch) {
        const stock = normalizeNumber(patch.stock, NaN);
        if (!Number.isFinite(stock) || stock < 0) {
            throw new Error("Stock must be a valid number (0 or more).");
        }
        next.stock = stock;
    }

    if ("active" in patch) {
        next.active = Boolean(patch.active);
    }

    const safePatch = stripUndefined({
        ...next,
        updatedAt: serverTimestamp(),
    });

    await updateDoc(doc(db, PRODUCTS_COL, id), safePatch);
}

/**
 * Admin alias for update product.
 */
export async function updateProductByAdmin(
    productId: string,
    patch: UpdateProductInput
): Promise<void> {
    await updateProduct(productId, patch);
}

/**
 * Delete product permanently from Firestore.
 */
export async function deleteProduct(productId: string): Promise<void> {
    const id = normalizeString(productId);
    if (!id) throw new Error("Invalid productId.");

    await deleteDoc(doc(db, PRODUCTS_COL, id));
}

/**
 * Admin alias for delete product.
 */
export async function deleteProductByAdmin(productId: string): Promise<void> {
    await deleteProduct(productId);
}

/**
 * Optional safer alternative:
 * soft delete product by setting active = false
 */
export async function deactivateProduct(productId: string): Promise<void> {
    const id = normalizeString(productId);
    if (!id) throw new Error("Invalid productId.");

    await updateDoc(doc(db, PRODUCTS_COL, id), {
        active: false,
        updatedAt: serverTimestamp(),
    });
}