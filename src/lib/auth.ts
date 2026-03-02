// src/lib/auth.ts

import { auth, db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import type { Role, UserDoc } from "@/types";

/**
 * Returns the currently authenticated Firebase user.
 * Throws an error if not authenticated.
 */
export function requireAuth() {
    const user = auth.currentUser;
    if (!user) {
        throw new Error("Not authenticated");
    }
    return user;
}

/**
 * Fetch full user document from Firestore by uid.
 * ✅ Handles missing doc + missing role safely.
 */
export async function getUserDoc(uid: string): Promise<UserDoc | null> {
    try {
        const snap = await getDoc(doc(db, "users", uid));
        if (!snap.exists()) return null;

        const data = snap.data() as Partial<UserDoc>;

        // Ensure role exists and is valid (prevents redirect failures)
        const role = data.role as Role | undefined;
        const validRoles: Role[] = ["customer", "rdc", "logistics", "ho"];

        return {
            id: snap.id,
            ...(data as UserDoc),
            role: validRoles.includes(role as Role) ? (role as Role) : ("customer" as Role),
        };
    } catch (e) {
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
 * Returns dashboard path based on role.
 */
export function redirectByRole(role: Role | null | undefined): string {
    switch (role) {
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