// src/services/orders.service.ts

import { auth, db } from "@/lib/firebase";
import {
    addDoc,
    collection,
    deleteDoc,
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
    type DocumentData,
    type FieldValue,
    type QueryDocumentSnapshot,
    type Timestamp,
} from "firebase/firestore";

import type { Order, OrderItem, OrderStatus } from "@/types";
import { createDelivery, getDeliveriesByOrder } from "@/services/deliveries.service";

const ORDERS_COL = "orders";
const INVENTORY_COL = "inventory";

/* =========================
   Local helper types
========================= */

type OrderTimestamp = Order["createdAt"];
type FirestoreTimestampLike = Timestamp | FieldValue | Date | null | undefined;

type FirestoreOrder = Omit<Order, "id" | "createdAt" | "updatedAt"> & {
    createdAt?: FirestoreTimestampLike;
    updatedAt?: FirestoreTimestampLike;
    logisticsId?: string;
    customerName?: string;
    assignedDriverName?: string;
};

type InventoryDoc = {
    rdcId?: string;
    productId?: string;
    qty?: number;
    updatedAt?: FirestoreTimestampLike;
};

type OrderItemLike = Partial<OrderItem> & {
    id?: string;
    sku?: string;
};

/* =========================
   Helpers
========================= */

function calcTotal(items: OrderItem[]) {
    return items.reduce((sum, i) => sum + Number(i.unitPrice) * Number(i.qty), 0);
}

function invDocId(rdcId: string, productId: string) {
    return `${String(rdcId ?? "").trim()}_${String(productId ?? "").trim()}`;
}

/** Firestore does NOT allow undefined values anywhere in the payload. */
function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
    return Object.fromEntries(
        Object.entries(obj).filter(([, v]) => v !== undefined)
    ) as T;
}

function isIndexError(error: unknown) {
    const message = error instanceof Error ? error.message : String(error ?? "");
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

function createdAtToMs(value: unknown) {
    if (
        value &&
        typeof value === "object" &&
        "toMillis" in value &&
        typeof (value as { toMillis?: unknown }).toMillis === "function"
    ) {
        return Number((value as { toMillis: () => number }).toMillis());
    }

    if (
        value &&
        typeof value === "object" &&
        "seconds" in value &&
        typeof (value as { seconds?: unknown }).seconds === "number"
    ) {
        return Number((value as { seconds: number }).seconds) * 1000;
    }

    const n = Number(value ?? 0);
    return Number.isFinite(n) ? n : 0;
}

/** Ensure Firestore doc field `id` can never override the real document id. */
function withDocId<T extends Record<string, unknown>>(data: T, id: string) {
    const output = { ...(data as Record<string, unknown>) };
    if (Object.prototype.hasOwnProperty.call(output, "id")) delete output.id;
    return { ...(output as T), id };
}

function asNumberSafe(value: unknown) {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
}

function normalizeProductId(item: OrderItemLike) {
    return String(item.productId ?? item.id ?? item.sku ?? "").trim();
}

function toOrderTimestamp(value: unknown): OrderTimestamp | undefined {
    if (!value) return undefined;

    if (value instanceof Date) {
        return value as OrderTimestamp;
    }

    if (
        typeof value === "object" &&
        value !== null &&
        (
            "seconds" in value ||
            "nanoseconds" in value ||
            "toMillis" in value ||
            "toDate" in value
        )
    ) {
        return value as OrderTimestamp;
    }

    return undefined;
}

function toOrder(data: FirestoreOrder, id: string): Order {
    const safe = withDocId(data, id);

    return {
        id: safe.id,
        customerId: String(safe.customerId ?? "").trim(),
        rdcId: String(safe.rdcId ?? "").trim(),
        items: Array.isArray(safe.items) ? (safe.items as OrderItem[]) : [],
        total: asNumberSafe(safe.total),
        status: (safe.status ?? "PLACED") as OrderStatus,
        eta: toOrderTimestamp(safe.eta),
        deliveryAddress: safe.deliveryAddress,
        deliveryLocation: safe.deliveryLocation,
        logisticsId: safe.logisticsId,
        customerName: safe.customerName,
        assignedDriverName: safe.assignedDriverName,
        createdAt: toOrderTimestamp(safe.createdAt),
        updatedAt: toOrderTimestamp(safe.updatedAt),
    };
}

function mapDocToOrder(d: QueryDocumentSnapshot<DocumentData>): Order {
    return toOrder(d.data() as FirestoreOrder, d.id);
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
}): Promise<Order> {
    if (!input.items.length) {
        throw new Error("Order must contain at least one item.");
    }

    const customerId = String(input.customerId ?? "").trim();
    const rdcId = String(input.rdcId ?? "").trim();

    if (!customerId) throw new Error("Invalid customerId.");
    if (!rdcId) throw new Error("Invalid rdcId.");

    const total = calcTotal(input.items);

    const payload: FirestoreOrder = stripUndefined({
        customerId,
        rdcId,
        items: input.items,
        total,
        status: "PLACED" as OrderStatus,
        deliveryAddress: input.deliveryAddress?.trim()
            ? input.deliveryAddress.trim()
            : undefined,
        deliveryLocation: input.deliveryLocation ?? undefined,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    });

    const ref = await addDoc(collection(db, ORDERS_COL), payload);

    return toOrder(payload, ref.id);
}

/* =========================
   List Orders
========================= */

export async function listOrdersByCustomer(customerId: string): Promise<Order[]> {
    const cid = String(customerId ?? "").trim();
    if (!cid) return [];

    try {
        const q1 = query(
            collection(db, ORDERS_COL),
            where("customerId", "==", cid),
            orderBy("createdAt", "desc")
        );
        const snaps = await getDocs(q1);
        return snaps.docs.map(mapDocToOrder);
    } catch (error: unknown) {
        if (!isIndexError(error)) throw error;

        const q2 = query(
            collection(db, ORDERS_COL),
            where("customerId", "==", cid),
            limit(200)
        );
        const snaps2 = await getDocs(q2);

        const list = snaps2.docs.map(mapDocToOrder);
        list.sort((a, b) => createdAtToMs(b.createdAt) - createdAtToMs(a.createdAt));
        return list;
    }
}

export async function listOrdersByRdc(rdcId: string): Promise<Order[]> {
    const rid = String(rdcId ?? "").trim();
    if (!rid) return [];

    try {
        const q1 = query(
            collection(db, ORDERS_COL),
            where("rdcId", "==", rid),
            orderBy("createdAt", "desc")
        );
        const snaps = await getDocs(q1);
        return snaps.docs.map(mapDocToOrder);
    } catch (error: unknown) {
        if (!isIndexError(error)) throw error;

        const q2 = query(
            collection(db, ORDERS_COL),
            where("rdcId", "==", rid),
            limit(200)
        );
        const snaps2 = await getDocs(q2);

        const list = snaps2.docs.map(mapDocToOrder);
        list.sort((a, b) => createdAtToMs(b.createdAt) - createdAtToMs(a.createdAt));
        return list;
    }
}

/* =========================
   Admin List / Search Orders
========================= */

export async function getAllOrders(): Promise<Order[]> {
    try {
        const q1 = query(collection(db, ORDERS_COL), orderBy("createdAt", "desc"));
        const snaps = await getDocs(q1);
        return snaps.docs.map(mapDocToOrder);
    } catch (error: unknown) {
        if (!isIndexError(error)) throw error;

        const q2 = query(collection(db, ORDERS_COL), limit(500));
        const snaps2 = await getDocs(q2);

        const list = snaps2.docs.map(mapDocToOrder);
        list.sort((a, b) => createdAtToMs(b.createdAt) - createdAtToMs(a.createdAt));
        return list;
    }
}

export async function searchOrders(term: string): Promise<Order[]> {
    const all = await getAllOrders();
    const q = String(term ?? "").trim().toLowerCase();

    if (!q) return all;

    return all.filter((order) => {
        const blob = [
            String(order.id ?? ""),
            String(order.customerId ?? ""),
            String(order.customerName ?? ""),
            String(order.rdcId ?? ""),
            String(order.status ?? ""),
            String(order.logisticsId ?? ""),
            String(order.assignedDriverName ?? ""),
            String(order.total ?? ""),
            String(order.deliveryAddress ?? ""),
        ]
            .join(" ")
            .toLowerCase();

        return blob.includes(q);
    });
}

/* =========================
   Get Single Order
========================= */

export async function getOrderById(orderId: string): Promise<Order | null> {
    const id = String(orderId ?? "").trim();
    if (!id) return null;

    const snap = await getDoc(doc(db, ORDERS_COL, id));
    if (!snap.exists()) return null;

    return toOrder(snap.data() as FirestoreOrder, snap.id);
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
   Admin Update / Delete Order
========================= */

export async function updateOrderByAdmin(
    orderId: string,
    patch: Partial<Order>
) {
    const id = String(orderId ?? "").trim();
    if (!id) throw new Error("Invalid orderId.");

    const { id: _omitId, createdAt: _omitCreatedAt, ...rest } = patch;

    const safePatch = stripUndefined({
        ...rest,
        updatedAt: serverTimestamp(),
    });

    await updateDoc(doc(db, ORDERS_COL, id), safePatch);
}

export async function deleteOrderByAdmin(orderId: string) {
    const id = String(orderId ?? "").trim();
    if (!id) throw new Error("Invalid orderId.");

    await deleteDoc(doc(db, ORDERS_COL, id));
}

/* =========================
   Approve Order (RDC)
========================= */

export async function approveOrder(orderId: string) {
    const id = String(orderId ?? "").trim();
    if (!id) throw new Error("Invalid orderId.");

    const snap = await getDoc(doc(db, ORDERS_COL, id));
    if (!snap.exists()) throw new Error("Order not found.");

    const order = toOrder(snap.data() as FirestoreOrder, snap.id);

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
   After packing, ensure a delivery exists.
========================= */

export async function packOrderAndDecreaseInventory(orderId: string) {
    const currentUser = auth.currentUser;
    if (!currentUser) throw new Error("Not authenticated.");

    const id = String(orderId ?? "").trim();
    if (!id) throw new Error("Invalid orderId.");

    let packedRdcId = "";
    let packedCustomerId = "";

    await runTransaction(db, async (tx) => {
        const orderRef = doc(db, ORDERS_COL, id);
        const orderSnap = await tx.get(orderRef);

        if (!orderSnap.exists()) throw new Error("Order not found.");

        const order = toOrder(orderSnap.data() as FirestoreOrder, orderSnap.id);

        if (order.status !== "APPROVED") {
            throw new Error("Only APPROVED orders can be packed.");
        }

        const rdcId = String(order.rdcId ?? "").trim();
        if (!rdcId) throw new Error("Order has invalid rdcId.");

        const customerId = String(order.customerId ?? "").trim();
        packedRdcId = rdcId;
        packedCustomerId = customerId;

        const items = Array.isArray(order.items) ? order.items : [];
        if (!items.length) throw new Error("Order has no items.");

        for (const item of items) {
            const productId = normalizeProductId(item);
            if (!productId) throw new Error("Order item has invalid productId.");

            const requiredQty = asNumberSafe(item.qty);
            if (!Number.isFinite(requiredQty) || requiredQty <= 0) {
                throw new Error(`Invalid qty for productId "${productId}".`);
            }

            const invRef = doc(db, INVENTORY_COL, invDocId(rdcId, productId));
            const invSnap = await tx.get(invRef);

            const inventoryData = invSnap.exists()
                ? (invSnap.data() as InventoryDoc)
                : undefined;

            const currentQty = invSnap.exists() ? asNumberSafe(inventoryData?.qty) : 0;

            if (currentQty < requiredQty) {
                throw new Error(
                    `Insufficient stock for "${productId}". Available: ${currentQty}, required: ${requiredQty}`
                );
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

    if (packedRdcId) {
        const existing = await getDeliveriesByOrder(id, packedCustomerId || undefined);
        if (!existing.length) {
            await createDelivery({ orderId: id, rdcId: packedRdcId });
        }
    }
}