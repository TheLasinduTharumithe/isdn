// src/services/orders.service.ts

import { auth, db } from "@/lib/firebase";
import {
    addDoc,
    collection,
    doc,
    getDoc,
    getDocs,
    limit,
    orderBy,
    query,
    runTransaction,
    serverTimestamp,
    updateDoc,
    where,
} from "firebase/firestore";

import type { Order, OrderItem, OrderStatus } from "@/types";
import { createDelivery, getDeliveriesByOrder } from "@/services/deliveries.service";

const ORDERS_COL = "orders";
const INVENTORY_COL = "inventory";

/* =========================
   Helpers
========================= */

function calcTotal(items: OrderItem[]) {
    return items.reduce((sum, i) => sum + Number(i.unitPrice) * Number(i.qty), 0);
}

function invDocId(rdcId: string, productId: string) {
    // normalize to prevent mismatch like " west " vs "west"
    return `${String(rdcId ?? "").trim()}_${String(productId ?? "").trim()}`;
}

/** Firestore does NOT allow undefined values anywhere in the payload. */
function stripUndefined<T extends Record<string, any>>(obj: T): T {
    return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T;
}

function isIndexError(e: any) {
    const msg = String(e?.message ?? "");
    const code = String(e?.code ?? "");
    return code === "failed-precondition" || /requires an index/i.test(msg) || /FAILED_PRECONDITION/i.test(msg);
}

function createdAtToMs(v: any) {
    if (v?.toMillis) return Number(v.toMillis());
    if (typeof v?.seconds === "number") return Number(v.seconds) * 1000;
    const n = Number(v ?? 0);
    return Number.isFinite(n) ? n : 0;
}

/** Ensure Firestore doc field `id` can never override the real document id. */
function withDocId<T extends Record<string, any>>(data: T, id: string) {
    const out: any = { ...(data as any) };
    if (Object.prototype.hasOwnProperty.call(out, "id")) delete out.id;
    out.id = id;
    return out as T & { id: string };
}

function asNumberSafe(v: any) {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
}

function normalizeProductId(item: any) {
    // Prefer item.productId; fallback to id; then fallback to sku
    return String(item?.productId ?? item?.id ?? item?.sku ?? "").trim();
}

/* =========================
   Create Order (Customer)
========================= */

export async function createOrder(input: {
    customerId: string;
    rdcId: string;
    items: OrderItem[];
    deliveryAddress?: string;
    deliveryLocation?: { lat: number; lng: number };
}) {
    if (!input.items.length) {
        throw new Error("Order must contain at least one item.");
    }

    const customerId = String(input.customerId ?? "").trim();
    const rdcId = String(input.rdcId ?? "").trim();
    if (!customerId) throw new Error("Invalid customerId.");
    if (!rdcId) throw new Error("Invalid rdcId.");

    const total = calcTotal(input.items);

    const payload = stripUndefined({
        customerId,
        rdcId,
        items: input.items,
        total,
        status: "PLACED" as OrderStatus,
        deliveryAddress: input.deliveryAddress?.trim() ? input.deliveryAddress.trim() : undefined,
        deliveryLocation: input.deliveryLocation ?? undefined,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    }) as Omit<Order, "id">;

    const ref = await addDoc(collection(db, ORDERS_COL), payload);
    return withDocId(payload as any, ref.id) as Order;
}

/* =========================
   List Orders
========================= */

export async function listOrdersByCustomer(customerId: string): Promise<Order[]> {
    const cid = String(customerId ?? "").trim();
    if (!cid) return [];

    try {
        const q1 = query(collection(db, ORDERS_COL), where("customerId", "==", cid), orderBy("createdAt", "desc"));
        const snaps = await getDocs(q1);
        return snaps.docs.map((d) => withDocId(d.data() as any, d.id) as Order);
    } catch (e: any) {
        if (!isIndexError(e)) throw e;

        const q2 = query(collection(db, ORDERS_COL), where("customerId", "==", cid), limit(200));
        const snaps2 = await getDocs(q2);

        const list = snaps2.docs.map((d) => withDocId(d.data() as any, d.id) as Order);
        list.sort((a, b) => createdAtToMs((b as any).createdAt) - createdAtToMs((a as any).createdAt));
        return list;
    }
}

export async function listOrdersByRdc(rdcId: string): Promise<Order[]> {
    const rid = String(rdcId ?? "").trim();
    if (!rid) return [];

    try {
        const q1 = query(collection(db, ORDERS_COL), where("rdcId", "==", rid), orderBy("createdAt", "desc"));
        const snaps = await getDocs(q1);
        return snaps.docs.map((d) => withDocId(d.data() as any, d.id) as Order);
    } catch (e: any) {
        if (!isIndexError(e)) throw e;

        const q2 = query(collection(db, ORDERS_COL), where("rdcId", "==", rid), limit(200));
        const snaps2 = await getDocs(q2);

        const list = snaps2.docs.map((d) => withDocId(d.data() as any, d.id) as Order);
        list.sort((a, b) => createdAtToMs((b as any).createdAt) - createdAtToMs((a as any).createdAt));
        return list;
    }
}

/* =========================
   Get Single Order
========================= */

export async function getOrderById(orderId: string): Promise<Order | null> {
    const id = String(orderId ?? "").trim();
    if (!id) return null;

    const snap = await getDoc(doc(db, ORDERS_COL, id));
    if (!snap.exists()) return null;

    return withDocId(snap.data() as any, snap.id) as Order;
}

/* =========================
   Update Order Status
========================= */

export async function updateOrderStatus(orderId: string, status: OrderStatus) {
    const id = String(orderId ?? "").trim();
    if (!id) throw new Error("Invalid orderId.");

    await updateDoc(doc(db, ORDERS_COL, id), {
        status,
        updatedAt: serverTimestamp(),
    });
}

/* =========================
   Approve Order (RDC)
========================= */

export async function approveOrder(orderId: string) {
    const id = String(orderId ?? "").trim();
    if (!id) throw new Error("Invalid orderId.");

    const snap = await getDoc(doc(db, ORDERS_COL, id));
    if (!snap.exists()) throw new Error("Order not found.");

    const order = withDocId(snap.data() as any, snap.id) as Order;

    if (order.status !== "PLACED") {
        throw new Error("Only PLACED orders can be approved.");
    }

    await updateDoc(doc(db, ORDERS_COL, id), {
        status: "APPROVED",
        updatedAt: serverTimestamp(),
    });
}

/* =========================
   Pack Order + Decrease Inventory (Atomic)
   ✅ FIX:
   - After packing, ensure a delivery exists so Logistics can see it.
========================= */

export async function packOrderAndDecreaseInventory(orderId: string) {
    const currentUser = auth.currentUser;
    if (!currentUser) throw new Error("Not authenticated.");

    const id = String(orderId ?? "").trim();
    if (!id) throw new Error("Invalid orderId.");

    // We'll capture rdcId/customerId from the order during transaction, then create delivery after.
    let packedRdcId = "";
    let packedCustomerId = "";

    await runTransaction(db, async (tx) => {
        const orderRef = doc(db, ORDERS_COL, id);
        const orderSnap = await tx.get(orderRef);

        if (!orderSnap.exists()) throw new Error("Order not found.");

        const order = withDocId(orderSnap.data() as any, orderSnap.id) as Order;

        if (order.status !== "APPROVED") {
            throw new Error("Only APPROVED orders can be packed.");
        }

        const rdcId = String((order as any).rdcId ?? "").trim();
        if (!rdcId) throw new Error("Order has invalid rdcId.");

        const customerId = String((order as any).customerId ?? "").trim();
        // customerId might be used by rules/queries in deliveries
        packedRdcId = rdcId;
        packedCustomerId = customerId;

        const items = Array.isArray((order as any).items) ? (order as any).items : [];
        if (!items.length) throw new Error("Order has no items.");

        for (const item of items) {
            const productId = normalizeProductId(item);
            if (!productId) throw new Error("Order item has invalid productId.");

            const requiredQty = asNumberSafe(item?.qty);
            if (!Number.isFinite(requiredQty) || requiredQty <= 0) {
                throw new Error(`Invalid qty for productId "${productId}".`);
            }

            const invRef = doc(db, INVENTORY_COL, invDocId(rdcId, productId));
            const invSnap = await tx.get(invRef);

            const currentQty = invSnap.exists() ? asNumberSafe((invSnap.data() as any)?.qty) : 0;

            if (currentQty < requiredQty) {
                throw new Error(`Insufficient stock for "${productId}". Available: ${currentQty}, required: ${requiredQty}`);
            }

            tx.set(
                invRef,
                {
                    rdcId,
                    productId,
                    qty: currentQty - requiredQty,
                    updatedAt: serverTimestamp(),
                },
                { merge: true }
            );
        }

        tx.update(orderRef, {
            status: "PACKED",
            updatedAt: serverTimestamp(),
        });
    });

    // ✅ After transaction: ensure a delivery exists (idempotent).
    // This is what makes the packed order show up on Logistics.
    if (packedRdcId) {
        // If your rules require customerId on delivery, createDelivery() already fetches it from order.
        // But we also avoid duplicates by checking existing deliveries for this order first.
        const existing = await getDeliveriesByOrder(id, packedCustomerId || undefined);
        if (!existing.length) {
            await createDelivery({ orderId: id, rdcId: packedRdcId });
        }
    }
}