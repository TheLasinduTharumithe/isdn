// src/services/deliveries.service.ts
// ✅ Fix: guarantee delivery creation + prevent duplicates
// ✅ Fix: add a staff-safe "exists by orderId" helper (no customerId dependency)
// ✅ Fix: createDeliveryIfMissing() for pack flow
// ✅ Fix: remove duplicate "id" spreads everywhere

import { db } from "@/lib/firebase";
import {
    addDoc,
    collection,
    doc,
    getDoc,
    getDocs,
    query,
    where,
    orderBy,
    serverTimestamp,
    updateDoc,
    runTransaction,
    limit,
    type DocumentSnapshot,
    type QueryDocumentSnapshot,
} from "firebase/firestore";

import type { Delivery, DeliveryStatus } from "@/types";

const DELIVERIES_COL = "deliveries";
const ORDERS_COL = "orders";

/** Firestore does NOT allow undefined values anywhere in the payload. */
function stripUndefined<T extends Record<string, any>>(obj: T): T {
    return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T;
}

/**
 * ✅ IMPORTANT:
 * Some documents may accidentally store an `id` field inside data.
 * TypeScript will error if we do: { id: snap.id, ...(snap.data() as Delivery) }
 * because "id" becomes duplicated.
 *
 * This helper ALWAYS removes data.id, then attaches snap.id.
 */
function snapToDelivery(
    snap: DocumentSnapshot | QueryDocumentSnapshot
): Delivery {
    const raw = (snap.data() ?? {}) as any;
    const { id: _ignore, ...rest } = raw; // remove any stored id field
    return { ...rest, id: snap.id } as Delivery;
}

/* =========================
   Create Delivery
   ✅ Adds customerId (from order) to support customer-safe queries + rules.
========================= */

export async function createDelivery(input: { orderId: string; rdcId: string; driverId?: string }) {
    const orderId = String(input.orderId ?? "").trim();
    const rdcId = String(input.rdcId ?? "").trim();
    const driverId = input.driverId ? String(input.driverId).trim() : undefined;

    if (!orderId) throw new Error("Invalid orderId.");
    if (!rdcId) throw new Error("Invalid rdcId.");

    // Fetch order to copy customerId into delivery (enables secure customer reads/lists)
    const orderSnap = await getDoc(doc(db, ORDERS_COL, orderId));
    if (!orderSnap.exists()) throw new Error("Order not found (cannot create delivery).");

    const customerId = String((orderSnap.data() as any)?.customerId ?? "").trim();

    const payload = stripUndefined({
        orderId,
        rdcId,
        driverId,
        customerId: customerId || undefined, // do not write empty string
        status: (driverId ? "ASSIGNED" : "PENDING") as DeliveryStatus,
        route: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    }) as Omit<Delivery, "id">;

    const ref = await addDoc(collection(db, DELIVERIES_COL), payload);

    // ✅ No duplicate id: payload has no id, we attach ref.id at the end
    return { ...payload, id: ref.id } as Delivery;
}

/* =========================
   ✅ Staff-safe helper: check if a delivery exists for an order
   (No customerId dependency, used by RDC pack flow)
========================= */

export async function getDeliveryByOrderId(orderId: string): Promise<Delivery | null> {
    const oid = String(orderId ?? "").trim();
    if (!oid) return null;

    const q = query(collection(db, DELIVERIES_COL), where("orderId", "==", oid), limit(1));
    const snaps = await getDocs(q);

    if (snaps.empty) return null;

    return snapToDelivery(snaps.docs[0]);
}

/* =========================
   ✅ Ensure delivery exists (idempotent)
   - If already exists -> return it
   - Else -> create new delivery
========================= */

export async function createDeliveryIfMissing(input: { orderId: string; rdcId: string; driverId?: string }) {
    const orderId = String(input.orderId ?? "").trim();
    const rdcId = String(input.rdcId ?? "").trim();
    if (!orderId) throw new Error("Invalid orderId.");
    if (!rdcId) throw new Error("Invalid rdcId.");

    const existing = await getDeliveryByOrderId(orderId);
    if (existing) return existing;

    return await createDelivery(input);
}

/* =========================
   Get Single Delivery
========================= */

export async function getDeliveryById(deliveryId: string): Promise<Delivery | null> {
    const id = String(deliveryId ?? "").trim();
    if (!id) return null;

    const snap = await getDoc(doc(db, DELIVERIES_COL, id));
    if (!snap.exists()) return null;

    return snapToDelivery(snap);
}

/* =========================
   Get Deliveries By Order
   ✅ Optional customerId filter (customer-safe list)
========================= */

export async function getDeliveriesByOrder(orderId: string, customerId?: string): Promise<Delivery[]> {
    const oid = String(orderId ?? "").trim();
    if (!oid) return [];

    const cid = customerId ? String(customerId).trim() : "";

    const base = collection(db, DELIVERIES_COL);

    const q = cid
        ? query(base, where("orderId", "==", oid), where("customerId", "==", cid), limit(20))
        : query(base, where("orderId", "==", oid), limit(20));

    const snaps = await getDocs(q);
    return snaps.docs.map(snapToDelivery);
}

/* =========================
   List Deliveries By RDC
   Fix for "query requires an index":
   - Try where + orderBy first
   - Fallback to where-only query and sort client-side
========================= */

export async function listDeliveriesByRdc(rdcId: string): Promise<Delivery[]> {
    const rid = String(rdcId ?? "").trim();
    if (!rid) return [];

    try {
        const q1 = query(
            collection(db, DELIVERIES_COL),
            where("rdcId", "==", rid),
            orderBy("createdAt", "desc")
        );

        const snaps = await getDocs(q1);
        return snaps.docs.map(snapToDelivery);
    } catch (e: any) {
        const msg = String(e?.message ?? "");
        const code = String(e?.code ?? "");
        const needsIndex =
            code === "failed-precondition" || /requires an index/i.test(msg) || /FAILED_PRECONDITION/i.test(msg);

        if (!needsIndex) throw e;

        const q2 = query(collection(db, DELIVERIES_COL), where("rdcId", "==", rid), limit(300));
        const snaps2 = await getDocs(q2);

        const list = snaps2.docs.map(snapToDelivery);

        list.sort((a, b) => {
            const aTs =
                (a as any)?.createdAt?.toMillis?.() ??
                (a as any)?.createdAt?.seconds ??
                Number((a as any)?.createdAt ?? 0);

            const bTs =
                (b as any)?.createdAt?.toMillis?.() ??
                (b as any)?.createdAt?.seconds ??
                Number((b as any)?.createdAt ?? 0);

            return bTs - aTs;
        });

        return list;
    }
}

/* =========================
   Update Delivery Status
========================= */

export async function updateDeliveryStatus(deliveryId: string, status: DeliveryStatus) {
    const id = String(deliveryId ?? "").trim();
    if (!id) throw new Error("Invalid deliveryId.");

    const patch: Record<string, any> = {
        status,
        updatedAt: serverTimestamp(),
    };

    if (status === "OUT_FOR_DELIVERY") patch.startedAt = serverTimestamp();
    if (status === "DELIVERED") patch.deliveredAt = serverTimestamp();

    await updateDoc(doc(db, DELIVERIES_COL, id), patch);
}

/* =========================
   Assign Driver
========================= */

export async function assignDriver(deliveryId: string, driverId: string) {
    const id = String(deliveryId ?? "").trim();
    const did = String(driverId ?? "").trim();
    if (!id) throw new Error("Invalid deliveryId.");
    if (!did) throw new Error("Invalid driverId.");

    await updateDoc(doc(db, DELIVERIES_COL, id), {
        driverId: did,
        status: "ASSIGNED",
        updatedAt: serverTimestamp(),
    });
}

/* =========================
   Update Live Location
========================= */

export async function updateDeliveryCurrentLocation(deliveryId: string, loc: { lat: number; lng: number }) {
    const id = String(deliveryId ?? "").trim();
    if (!id) throw new Error("Invalid deliveryId.");

    await updateDoc(doc(db, DELIVERIES_COL, id), {
        currentLocation: {
            lat: Number(loc.lat),
            lng: Number(loc.lng),
        },
        updatedAt: serverTimestamp(),
    });
}

/* =========================
   Append Route Point (Atomic)
========================= */

export async function appendRoutePoint(deliveryId: string, loc: { lat: number; lng: number }) {
    const id = String(deliveryId ?? "").trim();
    if (!id) throw new Error("Invalid deliveryId.");

    const ref = doc(db, DELIVERIES_COL, id);

    await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error("Delivery not found.");

        const data = snap.data() as any;
        const existingRoute = Array.isArray(data.route) ? data.route : [];

        const nextRoute = [...existingRoute, { lat: Number(loc.lat), lng: Number(loc.lng) }];

        tx.update(ref, {
            route: nextRoute,
            updatedAt: serverTimestamp(),
        });
    });
}