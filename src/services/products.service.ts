// src/services/products.service.ts

import { db } from "@/lib/firebase";
import {
    addDoc,
    collection,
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
} from "firebase/firestore";
import type { Product } from "@/types";

const PRODUCTS_COL = "products";

/** Firestore does NOT allow `undefined` values anywhere in writes. (shallow) */
function stripUndefined<T extends Record<string, any>>(obj: T): T {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(obj)) {
        if (v !== undefined) out[k] = v;
    }
    return out as T;
}

function toMillis(v: any): number {
    if (!v) return 0;
    if (typeof v === "number") return v;
    if (typeof v?.toMillis === "function") return Number(v.toMillis());
    if (typeof v?.seconds === "number") return Number(v.seconds) * 1000;
    return 0;
}

function isIndexError(e: any) {
    const msg = String(e?.message ?? "");
    const code = String(e?.code ?? "");
    return (
        code === "failed-precondition" ||
        /requires an index/i.test(msg) ||
        /FAILED_PRECONDITION/i.test(msg)
    );
}

function normalizeNumber(n: any, fallback = 0) {
    const x = Number(n);
    return Number.isFinite(x) ? x : fallback;
}

function normalizeString(s: any) {
    const t = String(s ?? "").trim();
    return t.length ? t : "";
}

/**
 * ✅ Prevent "id specified more than once"
 * If your document contains an `id` field, remove it,
 * then always use the Firestore doc id as the final id.
 */
function withDocId<T extends Record<string, any>>(d: QueryDocumentSnapshot<DocumentData>): T & { id: string } {
    const raw = (d.data() ?? {}) as T;
    const { id: _ignore, ...rest } = raw as any; // strip stored id if any
    return { ...(rest as T), id: d.id };
}

/**
 * List all active products (for customers).
 *
 * ✅ Robust approach:
 * - Try server-side ordering (faster + consistent) if index exists
 * - If index missing, fallback to where-only + client sort
 */
export async function listActiveProducts(): Promise<Product[]> {
    const col = collection(db, PRODUCTS_COL);

    try {
        const q1 = query(col, where("active", "==", true), orderBy("createdAt", "desc"));
        const snaps = await getDocs(q1);
        return snaps.docs.map((d) => withDocId<Product>(d) as Product);
    } catch (e: any) {
        if (!isIndexError(e)) throw e;

        const q2 = query(col, where("active", "==", true), limit(500));
        const snaps2 = await getDocs(q2);

        const list = snaps2.docs.map((d) => withDocId<Product>(d) as Product);
        return list.sort((a: any, b: any) => toMillis(b.createdAt) - toMillis(a.createdAt));
    }
}

/**
 * List all products for admin/HO screens.
 * (Optional filter: active)
 */
export async function listProducts(options?: { active?: boolean; max?: number }): Promise<Product[]> {
    const col = collection(db, PRODUCTS_COL);
    const max = Math.min(Math.max(Number(options?.max ?? 300), 1), 1000);

    const constraints: QueryConstraint[] = [];
    if (typeof options?.active === "boolean") constraints.push(where("active", "==", options.active));

    try {
        const q1 = query(col, ...constraints, orderBy("createdAt", "desc"), limit(max));
        const snaps = await getDocs(q1);
        return snaps.docs.map((d) => withDocId<Product>(d) as Product);
    } catch (e: any) {
        if (!isIndexError(e)) throw e;

        const q2 = query(col, ...constraints, limit(max));
        const snaps2 = await getDocs(q2);

        const list = snaps2.docs.map((d) => withDocId<Product>(d) as Product);
        return list.sort((a: any, b: any) => toMillis(b.createdAt) - toMillis(a.createdAt));
    }
}

/**
 * Get product by id (doc id).
 */
export async function getProductById(productId: string): Promise<Product | null> {
    const id = normalizeString(productId);
    if (!id) return null;

    const snap = await getDoc(doc(db, PRODUCTS_COL, id));
    if (!snap.exists()) return null;

    const raw = snap.data() as Product;
    const { id: _ignore, ...rest } = raw as any;
    return { ...(rest as Product), id: snap.id };
}

/**
 * Add a product (UI should restrict to HO role).
 *
 * ✅ Fixes:
 * - Strip undefined fields
 * - Normalize strings + numbers
 * - Ensure active defaults to true
 * - Avoid duplicate `id` key
 */
export async function addProduct(input: Omit<Product, "id" | "createdAt" | "updatedAt">): Promise<Product> {
    const name = normalizeString((input as any).name);
    const sku = normalizeString((input as any).sku);
    const category = normalizeString((input as any).category);
    const description = normalizeString((input as any).description);
    const imageUrl = normalizeString((input as any).imageUrl);
    const price = normalizeNumber((input as any).price, 0);

    if (!name) throw new Error("Product name is required.");
    if (!Number.isFinite(price) || price < 0) throw new Error("Price must be a valid number (0 or more).");

    const payload = stripUndefined({
        name,
        sku: sku || undefined,
        category: category || undefined,
        price,
        active: (input as any).active ?? true,
        imageUrl: imageUrl || undefined,
        description: description || undefined,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    }) as DocumentData;

    const ref = await addDoc(collection(db, PRODUCTS_COL), payload);

    // IMPORTANT: set id last, and do NOT spread as Product before id
    // (payload doesn't include id, but this pattern stays safe + consistent)
    return { ...(payload as Product), id: ref.id } as Product;
}

/**
 * Update product (HO only in rules/UI).
 * Keeps writes safe: strips undefined, updates updatedAt.
 */
export async function updateProduct(
    productId: string,
    patch: Partial<Omit<Product, "id" | "createdAt" | "updatedAt">>
): Promise<void> {
    const id = normalizeString(productId);
    if (!id) throw new Error("Invalid productId.");

    const next: Record<string, any> = {};

    if ("name" in patch) next.name = normalizeString((patch as any).name);
    if ("sku" in patch) next.sku = normalizeString((patch as any).sku) || undefined;
    if ("category" in patch) next.category = normalizeString((patch as any).category) || undefined;
    if ("description" in patch) next.description = normalizeString((patch as any).description) || undefined;
    if ("imageUrl" in patch) next.imageUrl = normalizeString((patch as any).imageUrl) || undefined;

    if ("price" in patch) {
        const p = normalizeNumber((patch as any).price, NaN);
        if (!Number.isFinite(p) || p < 0) throw new Error("Price must be a valid number (0 or more).");
        next.price = p;
    }

    if ("active" in patch) next.active = Boolean((patch as any).active);

    const safePatch = stripUndefined({
        ...next,
        updatedAt: serverTimestamp(),
    });

    await updateDoc(doc(db, PRODUCTS_COL, id), safePatch);
}