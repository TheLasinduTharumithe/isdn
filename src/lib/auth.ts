// src/lib/auth.ts

import { auth, db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import type { Role, UserDoc } from "@/types";

const VALID_ROLES: Role[] = ["customer", "rdc", "logistics", "ho", "admin"];

function isRole(v: unknown): v is Role {
    return VALID_ROLES.includes(v as Role);
}

/**
 * Returns the currently authenticated Firebase user.
 * SSR-safe: auth can be null on server/prerender.
 * Throws an error if not authenticated.
 */
export function requireAuth() {
    if (!auth) {
        throw new Error("Auth is not available on server. Call requireAuth() in a client component only.");
    }

    const user = auth.currentUser;
    if (!user) {
        throw new Error("Not authenticated");
    }

    return user;
}

/**
 * Fetch full user document from Firestore by uid.
 * Handles missing doc + missing/invalid role safely.
 */
export async function getUserDoc(uid: string): Promise<UserDoc | null> {
    try {
        if (!uid?.trim()) return null;

        const snap = await getDoc(doc(db, "users", uid));
        if (!snap.exists()) return null;

        const data = snap.data() as Partial<UserDoc>;
        const role: Role = isRole(data.role) ? data.role : "customer";

        return {
            id: snap.id,
            ...(data as UserDoc),
            role,
        };
    } catch {
        // If Firestore rules block read or network fails, return null
        return null;
    }
}

/**
 * Returns only the role of a user by uid.
 */
export async function getUserRole(uid: string): Promise<Role | null> {
    const userDoc = await getUserDoc(uid);
    return userDoc?.role ?? null;
}

/**
 * Convenience role check helpers
 */
export function isAdmin(role: Role | null | undefined): boolean {
    return role === "admin";
}

export function isHO(role: Role | null | undefined): boolean {
    return role === "ho";
}

export function isRDC(role: Role | null | undefined): boolean {
    return role === "rdc";
}

export function isLogistics(role: Role | null | undefined): boolean {
    return role === "logistics";
}

export function isCustomer(role: Role | null | undefined): boolean {
    return role === "customer";
}

/**
 * Returns dashboard path based on role.
 */
export function redirectByRole(role: Role | null | undefined): string {
    switch (role) {
        case "admin":
            return "/admin";
        case "customer":
            return "/customer";
        case "rdc":
            return "/rdc";
        case "logistics":
            return "/logistics";
        case "ho":
            return "/ho";
        default:
            return "/login";
    }
}