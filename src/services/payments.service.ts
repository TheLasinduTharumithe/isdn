// src/services/payments.service.ts

import { db } from "@/lib/firebase";
import {
    addDoc,
    collection,
    doc,
    getDocs,
    query,
    where,
    serverTimestamp,
    updateDoc,
} from "firebase/firestore";

export type PaymentStatus = "PENDING" | "PAID" | "FAILED";

export interface Payment {
    id?: string;
    orderId: string;
    customerId: string;
    amount: number;
    method: string;
    status: PaymentStatus;
    createdAt?: any;
    paidAt?: any;
    updatedAt?: any;
}

const PAYMENTS_COL = "payments";

/** Firestore does NOT allow undefined values anywhere in the payload. */
function stripUndefined<T extends Record<string, any>>(obj: T): T {
    return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T;
}

/**
 * Create a new payment record (default status: PENDING)
 * Fix: guard against undefined orderId / customerId and strip undefined fields.
 */
export async function createPayment(
    orderId: string,
    customerId: string,
    amount: number,
    method: string
): Promise<Payment> {
    const safeOrderId = String(orderId ?? "").trim();
    const safeCustomerId = String(customerId ?? "").trim();

    if (!safeOrderId) throw new Error("Invalid orderId for payment.");
    if (!safeCustomerId) throw new Error("Invalid customerId for payment.");

    const payload = stripUndefined({
        orderId: safeOrderId,
        customerId: safeCustomerId,
        amount: Number(amount ?? 0),
        method: String(method ?? "CARD"),
        status: "PENDING" as PaymentStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    }) as Omit<Payment, "id">;

    const ref = await addDoc(collection(db, PAYMENTS_COL), payload);

    return {
        id: ref.id,
        ...payload,
    };
}

/**
 * Mark a payment as PAID
 */
export async function markPaymentPaid(paymentId: string) {
    const id = String(paymentId ?? "").trim();
    if (!id) throw new Error("Invalid paymentId.");

    const ref = doc(db, PAYMENTS_COL, id);

    await updateDoc(ref, {
        status: "PAID",
        paidAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    });
}

/**
 * Get payment record by orderId
 */
export async function getPaymentByOrder(orderId: string): Promise<Payment | null> {
    const id = String(orderId ?? "").trim();
    if (!id) return null;

    const q = query(collection(db, PAYMENTS_COL), where("orderId", "==", id));
    const snaps = await getDocs(q);

    if (snaps.empty) return null;

    const d = snaps.docs[0];
    return {
        id: d.id,
        ...(d.data() as Payment),
    };
}