// src/services/users.service.ts

import { db } from "@/lib/firebase";
import {
    collection,
    deleteDoc,
    doc,
    getDoc,
    getDocs,
    query,
    serverTimestamp,
    setDoc,
    updateDoc,
    where,
    type Timestamp,
    type FieldValue,
    type QueryDocumentSnapshot,
    type DocumentData,
} from "firebase/firestore";

import type { Role, UserDoc } from "@/types";

const USERS_COL = "users";

/* =========================================================
   Local Firestore-compatible extensions
========================================================= */

type FirestoreTimestampLike = Timestamp | FieldValue | Date | null | undefined;

type FirestoreUserDoc = Omit<UserDoc, "createdAt" | "updatedAt"> & {
    rdcId?: string | null;
    avatarBase64?: string | null;
    createdAt?: FirestoreTimestampLike;
    updatedAt?: FirestoreTimestampLike;
};

export type CreateUserInput = Omit<UserDoc, "id" | "createdAt" | "updatedAt"> & {
    rdcId?: string | null;
    avatarBase64?: string | null;
};

export type UpdateUserInput = Partial<{
    name: string;
    email: string;
    role: Role;
    rdcId: string | null;
    avatarBase64: string | null;
    address: string;
    location: { lat: number; lng: number } | null;
}>;

/* =========================================================
   Helpers
========================================================= */

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
    return Object.fromEntries(
        Object.entries(obj).filter(([, value]) => value !== undefined)
    ) as T;
}

function toUserDoc(snapshot: QueryDocumentSnapshot<DocumentData> | { id: string; data: () => DocumentData }): UserDoc {
    const raw = (snapshot.data() ?? {}) as FirestoreUserDoc;
    const { id: _ignored, ...rest } = raw as FirestoreUserDoc & { id?: string };

    return {
        ...(rest as UserDoc),
        id: snapshot.id,
    };
}

function toMillisSafe(value: unknown): number {
    if (
        value &&
        typeof value === "object" &&
        "toMillis" in value &&
        typeof (value as { toMillis?: unknown }).toMillis === "function"
    ) {
        return (value as { toMillis: () => number }).toMillis();
    }

    if (value instanceof Date) return value.getTime();
    return 0;
}

function normalizeText(value: string): string {
    return value.trim().toLowerCase();
}

/* =========================================================
   Core user document methods
========================================================= */

/**
 * Create or merge user doc in Firestore.
 * Doc id should be same as Firebase Auth uid.
 */
export async function createUserDoc(uid: string, data: CreateUserInput): Promise<UserDoc> {
    const cleanUid = String(uid ?? "").trim();
    if (!cleanUid) throw new Error("Invalid uid.");

    const ref = doc(db, USERS_COL, cleanUid);

    const payload = stripUndefined({
        name: data.name ?? "",
        email: data.email ?? "",
        role: data.role,
        rdcId: data.rdcId ?? null,
        address: data.address ?? "",
        location: data.location ?? null,
        avatarBase64: data.avatarBase64 ?? null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    });

    await setDoc(ref, payload, { merge: true });

    return {
        id: cleanUid,
        name: data.name ?? "",
        email: data.email ?? "",
        role: data.role,
        rdcId: data.rdcId ?? undefined,
        address: data.address,
        location: data.location,
        createdAt: undefined,
        updatedAt: undefined,
    };
}

/**
 * Get a single user doc by uid.
 */
export async function getUserDoc(uid: string): Promise<UserDoc | null> {
    const cleanUid = String(uid ?? "").trim();
    if (!cleanUid) return null;

    const snap = await getDoc(doc(db, USERS_COL, cleanUid));
    if (!snap.exists()) return null;

    return toUserDoc(snap);
}

/**
 * Get all users.
 * Useful for admin panel.
 */
export async function getAllUsers(): Promise<UserDoc[]> {
    const snaps = await getDocs(collection(db, USERS_COL));
    const users = snaps.docs.map((d) => toUserDoc(d));

    users.sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt));
    return users;
}

/**
 * List users by role.
 * Client-side sort avoids composite index requirements.
 */
export async function listUsersByRole(role: Role): Promise<UserDoc[]> {
    const qRef = query(collection(db, USERS_COL), where("role", "==", role));
    const snaps = await getDocs(qRef);

    const users = snaps.docs.map((d) => toUserDoc(d));
    users.sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt));

    return users;
}

/**
 * Search users in memory.
 * This is easiest for admin pages.
 */
export async function searchUsers(term: string): Promise<UserDoc[]> {
    const allUsers = await getAllUsers();
    const q = normalizeText(term);

    if (!q) return allUsers;

    return allUsers.filter((user) => {
        const name = normalizeText(user.name ?? "");
        const email = normalizeText(user.email ?? "");
        const role = normalizeText(user.role ?? "");
        const rdcId = normalizeText(user.rdcId ?? "");

        return (
            name.includes(q) ||
            email.includes(q) ||
            role.includes(q) ||
            rdcId.includes(q)
        );
    });
}

/**
 * Update user profile doc only.
 */
export async function updateUserDoc(uid: string, patch: UpdateUserInput): Promise<void> {
    const cleanUid = String(uid ?? "").trim();
    if (!cleanUid) throw new Error("Invalid uid.");

    const ref = doc(db, USERS_COL, cleanUid);

    const payload = stripUndefined({
        ...patch,
        ...(patch.rdcId === undefined ? {} : { rdcId: patch.rdcId ?? null }),
        ...(patch.location === undefined ? {} : { location: patch.location ?? null }),
        ...(patch.address === undefined ? {} : { address: patch.address }),
        ...(patch.avatarBase64 === undefined
            ? {}
            : { avatarBase64: patch.avatarBase64 ?? null }),
        updatedAt: serverTimestamp(),
    });

    await updateDoc(ref, payload);
}

/**
 * Delete Firestore user profile only.
 * Does NOT delete Firebase Auth user.
 */
export async function deleteUserDoc(uid: string): Promise<void> {
    const cleanUid = String(uid ?? "").trim();
    if (!cleanUid) return;

    await deleteDoc(doc(db, USERS_COL, cleanUid));
}

/* =========================================================
   Admin helpers
========================================================= */

/**
 * Admin alias for update.
 */
export async function updateUserByAdmin(
    uid: string,
    patch: UpdateUserInput
): Promise<void> {
    await updateUserDoc(uid, patch);
}

/**
 * Admin alias for delete.
 */
export async function deleteUserByAdmin(uid: string): Promise<void> {
    await deleteUserDoc(uid);
}

/**
 * Admin can upsert user profile.
 * Useful when managing system users from admin panel.
 */
export async function upsertUserByAdmin(
    uid: string,
    data: CreateUserInput
): Promise<UserDoc> {
    return createUserDoc(uid, data);
}

/* =========================================================
   Avatar helpers (Firestore-only, no Storage)
========================================================= */

export async function updateMyAvatar(uid: string, avatarBase64: string): Promise<void> {
    await updateUserDoc(uid, { avatarBase64 });
}

export async function removeMyAvatar(uid: string): Promise<void> {
    await updateUserDoc(uid, { avatarBase64: null });
}

function normalizeAvatar64Output(raw: unknown): string {
    if (typeof raw === "string") return raw;

    if (raw && typeof raw === "object") {
        const obj = raw as Record<string, unknown>;

        const pick =
            (typeof obj.dataUrl === "string" && obj.dataUrl) ||
            (typeof obj.dataURI === "string" && obj.dataURI) ||
            (typeof obj.uri === "string" && obj.uri) ||
            (typeof obj.url === "string" && obj.url) ||
            (typeof obj.webp === "string" && obj.webp) ||
            (typeof obj.base64 === "string" && obj.base64) ||
            null;

        if (pick) return pick;
    }

    console.error("avatar64 returned unexpected value:", raw);
    throw new Error("Avatar conversion failed (unexpected avatar64 output).");
}

/**
 * Convert uploaded image file -> small WebP/base64 using avatar64
 * then store in Firestore.
 *
 * Must be called from client/browser only.
 */
export async function setMyAvatarFromFile(
    uid: string,
    file: File,
    opts?: { size?: number; quality?: number }
): Promise<string> {
    if (!file.type.startsWith("image/")) {
        throw new Error("Please select an image file.");
    }

    const Avatar64 = await import("avatar64");

    const avatar64Module = Avatar64 as Record<string, unknown>;

    const size = opts?.size ?? 192;
    const quality = opts?.quality ?? 0.82;

    let raw: unknown;

    if (typeof avatar64Module.fileToWebpBase64 === "function") {
        raw = await (avatar64Module.fileToWebpBase64 as (
            file: File,
            opts?: { size?: number; quality?: number }
        ) => Promise<unknown>)(file, { size, quality });
    } else if (typeof avatar64Module.fileToBase64Webp === "function") {
        raw = await (avatar64Module.fileToBase64Webp as (
            file: File,
            opts?: { size?: number; quality?: number }
        ) => Promise<unknown>)(file, { size, quality });
    } else if (typeof avatar64Module.toWebpBase64 === "function") {
        raw = await (avatar64Module.toWebpBase64 as (
            file: File,
            opts?: { size?: number; quality?: number }
        ) => Promise<unknown>)(file, { size, quality });
    } else if (typeof avatar64Module.default === "function") {
        raw = await (avatar64Module.default as (
            file: File,
            opts?: { size?: number; quality?: number }
        ) => Promise<unknown>)(file, { size, quality });
    } else {
        throw new Error("avatar64 export not found. Check the library version/exports.");
    }

    const out = normalizeAvatar64Output(raw);
    const dataUrl = out.startsWith("data:image/")
        ? out
        : `data:image/webp;base64,${out}`;

    await updateMyAvatar(uid, dataUrl);
    return dataUrl;
}