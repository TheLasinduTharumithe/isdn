// src/services/rdcs.service.ts

import { db } from "@/lib/firebase";
import {
    collection,
    doc,
    getDoc,
    getDocs,
    addDoc,
    serverTimestamp,
    type DocumentData,
    type QueryDocumentSnapshot,
} from "firebase/firestore";
import type { Rdc } from "@/types";

const RDCS_COL = "rdcs";

/** Firestore doesn't allow undefined anywhere in payloads. */
function stripUndefined<T extends Record<string, any>>(obj: T): T {
    return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T;
}

function asErrorMessage(e: any) {
    const code = String(e?.code ?? "");
    const msg = String(e?.message ?? "");

    // Common permission error in Firebase
    if (code === "permission-denied" || /missing or insufficient permissions/i.test(msg)) {
        return "Missing or insufficient permissions. Check Firestore rules for rdcs.";
    }
    return msg || "Something went wrong.";
}

function normalizeLatLng(loc: { lat: number; lng: number }) {
    const lat = Number(loc?.lat);
    const lng = Number(loc?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        throw new Error("Invalid location. lat/lng must be valid numbers.");
    }
    return { lat, lng };
}

function normalizeStr(v: unknown, label: string) {
    const s = String(v ?? "").trim();
    if (!s) throw new Error(`Invalid ${label}.`);
    return s;
}

/**
 * ✅ Prevent "id is specified more than once" everywhere
 * - removes any `id` stored inside Firestore doc data
 * - always sets `id` from doc.id LAST
 */
function withDocId<T extends Record<string, any>>(snap: QueryDocumentSnapshot): T & { id: string } {
    const raw = (snap.data() ?? {}) as T;
    // remove stored id if it exists in data
    const { id: _ignore, ...rest } = raw as any;
    return { ...(rest as T), id: snap.id };
}

/**
 * List all RDCs
 */
export async function listRdcs(): Promise<Array<Rdc & { id: string }>> {
    try {
        const snaps = await getDocs(collection(db, RDCS_COL));
        return snaps.docs.map((d) => withDocId<Rdc>(d));
    } catch (e: any) {
        throw new Error(asErrorMessage(e));
    }
}

/**
 * Get single RDC by id
 */
export async function getRdcById(id: string): Promise<(Rdc & { id: string }) | null> {
    const rid = String(id ?? "").trim();
    if (!rid) return null;

    try {
        const snap = await getDoc(doc(db, RDCS_COL, rid));
        if (!snap.exists()) return null;

        const raw = (snap.data() ?? {}) as Rdc;
        const { id: _ignore, ...rest } = raw as any;

        return { ...(rest as Rdc), id: snap.id };
    } catch (e: any) {
        throw new Error(asErrorMessage(e));
    }
}

/**
 * Create new RDC
 */
export async function createRdc(data: {
    name: string;
    province: string;
    location: { lat: number; lng: number };
}): Promise<Rdc & { id: string }> {
    try {
        const name = normalizeStr(data?.name, "name");
        const province = normalizeStr(data?.province, "province");
        const location = normalizeLatLng(data?.location);

        const payload = stripUndefined({
            name,
            province,
            location,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        }) as unknown as Rdc & DocumentData;

        const ref = await addDoc(collection(db, RDCS_COL), payload);

        // ✅ id last (prevents duplicate-id TS error)
        const { id: _ignore, ...rest } = (payload as any) ?? {};
        return { ...(rest as Rdc), id: ref.id };
    } catch (e: any) {
        throw new Error(asErrorMessage(e));
    }
}