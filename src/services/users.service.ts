// src/services/users.service.ts

import { db } from "@/lib/firebase";
import {
    doc,
    getDoc,
    setDoc,
    serverTimestamp,
    collection,
    getDocs,
    query,
    where,
    updateDoc,
    deleteDoc,
} from "firebase/firestore";

import type { Role, UserDoc } from "@/types";

const USERS_COL = "users";

/**
 * IMPORTANT:
 * Your UserDoc type currently does NOT include avatarBase64 (based on build error).
 * We still support storing avatarBase64 in Firestore by extending the type locally.
 */
type UserDocExtra = {
    rdcId?: string | null;
    avatarBase64?: string | null;
};

/** Create input: allow extra fields even if UserDoc type doesn't declare them. */
type CreateUserInput = Omit<UserDoc, "id" | "createdAt" | "updatedAt"> &
    UserDocExtra & {
    createdAt?: any;
    updatedAt?: any;
};

/**
 * Update input:
 * DO NOT use Pick<UserDoc, "avatarBase64"> because avatarBase64 is not in UserDoc.
 * Define the shape explicitly (safe + future-proof).
 */
type UpdateUserInput = Partial<{
    name: string;
    email: string;
    role: Role;
    rdcId: string | null;
    avatarBase64: string | null;
}>;

function stripUndefined<T extends Record<string, any>>(obj: T): T {
    // ✅ Firestore does NOT allow undefined values
    return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T;
}

/**
 * Remove any accidental `id` stored inside Firestore doc data
 * to prevent: "id is specified more than once"
 */
function withDocId<T extends Record<string, any>>(docId: string, data: T) {
    // If someone accidentally stored { id: "..." } inside doc, remove it
    // then attach the real Firestore docId as id
    const { id: _ignored, ...rest } = (data ?? {}) as any;
    return { ...rest, id: docId } as any;
}

/**
 * Create (or merge) the user document in Firestore.
 * Doc id must be the same as Firebase Auth uid.
 */
export async function createUserDoc(uid: string, data: CreateUserInput) {
    const cleanUid = String(uid ?? "").trim();
    if (!cleanUid) throw new Error("Invalid uid.");

    const ref = doc(db, USERS_COL, cleanUid);

    const payload = stripUndefined({
        name: (data as any)?.name ?? "",
        email: (data as any)?.email ?? "",
        role: (data as any)?.role,
        // keep optional fields consistent
        rdcId: (data as any)?.rdcId ?? null,
        avatarBase64: (data as any)?.avatarBase64 ?? null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    });

    await setDoc(ref, payload, { merge: true });

    // Return a safe object (avoid duplicate id fields)
    return withDocId(cleanUid, payload) as UserDoc;
}

/**
 * Get a single user document by uid.
 */
export async function getUserDoc(uid: string): Promise<UserDoc | null> {
    const cleanUid = String(uid ?? "").trim();
    if (!cleanUid) return null;

    const snap = await getDoc(doc(db, USERS_COL, cleanUid));
    if (!snap.exists()) return null;

    return withDocId(snap.id, snap.data() as any) as UserDoc;
}

/**
 * List all users that match a given role.
 * ✅ Avoid Firestore composite index by NOT using orderBy() with where().
 * Sorting is done client-side.
 */
export async function listUsersByRole(role: Role): Promise<UserDoc[]> {
    const qRef = query(collection(db, USERS_COL), where("role", "==", role));
    const snaps = await getDocs(qRef);

    const users = snaps.docs.map((d) => withDocId(d.id, d.data() as any) as UserDoc);

    // ✅ Sort locally (newest first if createdAt exists)
    users.sort((a: any, b: any) => {
        const aMs = a?.createdAt?.toMillis?.() ?? 0;
        const bMs = b?.createdAt?.toMillis?.() ?? 0;
        return bMs - aMs;
    });

    return users;
}

/**
 * Update a user document by uid (Firestore profile only).
 * ✅ Automatically sets updatedAt.
 * ✅ Strips undefined to avoid Firestore errors.
 */
export async function updateUserDoc(uid: string, patch: UpdateUserInput) {
    const cleanUid = String(uid ?? "").trim();
    if (!cleanUid) throw new Error("Invalid uid.");

    const ref = doc(db, USERS_COL, cleanUid);

    const payload = stripUndefined({
        ...patch,

        // keep rdcId consistent (null instead of undefined)
        ...(patch.rdcId === undefined ? {} : { rdcId: patch.rdcId ?? null }),

        // keep avatarBase64 consistent (null instead of undefined)
        ...(patch.avatarBase64 === undefined ? {} : { avatarBase64: patch.avatarBase64 ?? null }),

        updatedAt: serverTimestamp(),
    });

    await updateDoc(ref, payload as any);
}

/**
 * Delete a user document by uid (Firestore profile only).
 * ⚠️ Does NOT delete Firebase Auth user.
 */
export async function deleteUserDoc(uid: string) {
    const cleanUid = String(uid ?? "").trim();
    if (!cleanUid) return;

    await deleteDoc(doc(db, USERS_COL, cleanUid));
}

/* ------------------------------------------------------------------ */
/* Avatar helpers (Firestore-only, no Storage)                         */
/* ------------------------------------------------------------------ */

export async function updateMyAvatar(uid: string, avatarBase64: string) {
    await updateUserDoc(uid, { avatarBase64 });
}

export async function removeMyAvatar(uid: string) {
    await updateUserDoc(uid, { avatarBase64: null });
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
    throw new Error("Avatar conversion failed (unexpected avatar64 output).");
}

/**
 * Convert an uploaded image file -> small WebP base64 using avatar64
 * then store in Firestore.
 *
 * ✅ Must be called from the browser (client component)
 */
export async function setMyAvatarFromFile(
    uid: string,
    file: File,
    opts?: { size?: number; quality?: number }
) {
    if (!file.type.startsWith("image/")) {
        throw new Error("Please select an image file.");
    }

    // Dynamic import so it never runs on the server
    const Avatar64: any = await import("avatar64");

    const size = opts?.size ?? 192; // keep small to stay under Firestore 1MB doc limit
    const quality = opts?.quality ?? 0.82;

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
        throw new Error("avatar64 export not found. Check the library version/exports.");
    }

    const out = normalizeAvatar64Output(raw);

    // Ensure we store a data URL (so <img src> works)
    const dataUrl = out.startsWith("data:image/") ? out : `data:image/webp;base64,${out}`;

    await updateMyAvatar(uid, dataUrl);
    return dataUrl;
}