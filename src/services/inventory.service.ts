// src/services/inventory.service.ts

import { db } from "@/lib/firebase";
import {
    collection,
    doc,
    getDoc,
    getDocs,
    query,
    where,
    serverTimestamp,
    setDoc,
    updateDoc,
    runTransaction,
    limit,
    type QueryDocumentSnapshot,
    type DocumentSnapshot,
} from "firebase/firestore";

import type { InventoryItem } from "@/types";

const INVENTORY_COL = "inventory";

function cleanId(v: unknown) {
    return String(v ?? "").trim();
}

function invDocId(rdcId: string, productId: string) {
    // ✅ normalize ids to avoid mismatches (spaces / undefined)
    const rid = cleanId(rdcId);
    const pid = cleanId(productId);
    return `${rid}_${pid}`;
}

function toSafeQty(v: unknown) {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
}

/** Remove any stored `id` field from Firestore data, then apply `doc.id` as the real id. */
function withDocId<T extends Record<string, any>>(
    snap: QueryDocumentSnapshot | DocumentSnapshot
): T & { id: string } {
    const raw = ((snap.data?.() ?? {}) as any) as T;
    const { id: _ignore, ...rest } = raw; // prevent "id specified more than once"
    return { ...(rest as T), id: snap.id };
}

/**
 * Get all inventory items for a specific RDC.
 */
export async function getInventoryByRdc(rdcId: string): Promise<InventoryItem[]> {
    const rid = cleanId(rdcId);
    if (!rid) return [];

    // Simple where() query (avoid index issues)
    const qRef = query(collection(db, INVENTORY_COL), where("rdcId", "==", rid), limit(500));
    const snaps = await getDocs(qRef);

    return snaps.docs.map((d) => withDocId<InventoryItem>(d) as InventoryItem);
}

/**
 * Create or update inventory quantity for a product in an RDC (Upsert).
 */
export async function upsertInventoryQty(rdcId: string, productId: string, qty: number): Promise<InventoryItem> {
    const rid = cleanId(rdcId);
    const pid = cleanId(productId);

    if (!rid) throw new Error("Invalid rdcId.");
    if (!pid) throw new Error("Invalid productId.");

    const nQty = Number(qty);
    if (!Number.isFinite(nQty) || nQty < 0) {
        throw new Error("Qty must be a valid number (0 or more).");
    }

    const id = invDocId(rid, pid);
    const ref = doc(db, INVENTORY_COL, id);

    // ✅ never store undefined; and DO NOT store id in payload
    const payload: Omit<InventoryItem, "id"> = {
        rdcId: rid,
        productId: pid,
        qty: nQty,
        updatedAt: serverTimestamp() as any,
    };

    await setDoc(ref, payload, { merge: true });

    // Fetch back to get serverTimestamp-resolved values
    const snap = await getDoc(ref);
    if (!snap.exists()) {
        // extremely rare, but keeps return type consistent
        return { id, rdcId: rid, productId: pid, qty: nQty } as InventoryItem;
    }

    return withDocId<InventoryItem>(snap) as InventoryItem;
}

/**
 * Update inventory quantity directly (must exist).
 */
export async function updateInventoryQty(
    rdcId: string,
    productId: string,
    qty: number
): Promise<InventoryItem> {
    const rid = cleanId(rdcId);
    const pid = cleanId(productId);

    if (!rid) throw new Error("Invalid rdcId.");
    if (!pid) throw new Error("Invalid productId.");

    const nQty = Number(qty);
    if (!Number.isFinite(nQty) || nQty < 0) {
        throw new Error("Qty must be a valid number (0 or more).");
    }

    const id = invDocId(rid, pid);
    const ref = doc(db, INVENTORY_COL, id);

    // ✅ clearer error than updateDoc on missing
    const existing = await getDoc(ref);
    if (!existing.exists()) {
        throw new Error(
            `Inventory item not found for rdcId="${rid}" productId="${pid}". Create it first.`
        );
    }

    await updateDoc(ref, {
        qty: nQty,
        updatedAt: serverTimestamp(),
    });

    const snap = await getDoc(ref);
    if (!snap.exists()) {
        throw new Error("Inventory item disappeared after update (unexpected).");
    }

    return withDocId<InventoryItem>(snap) as InventoryItem;
}

/**
 * Decrease quantity atomically using a Firestore transaction.
 * Throws if not enough stock or inventory doc doesn't exist.
 */
export async function decreaseInventoryQtyAtomic(
    rdcId: string,
    productId: string,
    decBy: number
): Promise<InventoryItem> {
    const rid = cleanId(rdcId);
    const pid = cleanId(productId);

    if (!rid) throw new Error("Invalid rdcId.");
    if (!pid) throw new Error("Invalid productId.");

    const amount = Number(decBy);
    if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error("decBy must be a positive number.");
    }

    const id = invDocId(rid, pid);
    const ref = doc(db, INVENTORY_COL, id);

    return await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);

        if (!snap.exists()) {
            throw new Error(
                `Inventory item not found. Expected doc: inventory/${id} (rdcId="${rid}", productId="${pid}").`
            );
        }

        const data = snap.data() as any;
        const currentQty = toSafeQty(data?.qty);

        if (currentQty < amount) {
            throw new Error(`Insufficient stock. Available: ${currentQty}, need: ${amount}`);
        }

        const nextQty = currentQty - amount;

        tx.update(ref, {
            qty: nextQty,
            updatedAt: serverTimestamp(),
        });

        // Deterministic return object (no serverTimestamp placeholder)
        return {
            id,
            rdcId: rid,
            productId: pid,
            qty: nextQty,
        } as InventoryItem;
    });
}