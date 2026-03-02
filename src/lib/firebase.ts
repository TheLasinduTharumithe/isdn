// src/lib/firebase.ts

import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import {
    getAuth,
    setPersistence,
    browserLocalPersistence,
    type Auth,
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "",
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "",
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
};

// ✅ Init app once (safe on server + client)
const app: FirebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);

// ✅ Firestore is fine on server, but your rules may still require auth for reads.
export const db = getFirestore(app);

// ✅ IMPORTANT: Only create Auth in the browser.
// This prevents Next.js build/prerender from trying to init Auth and failing.
export const auth: Auth | null =
    typeof window !== "undefined" ? getAuth(app) : null;

// ✅ Persist auth session across refresh/tabs (browser only)
if (typeof window !== "undefined" && auth) {
    setPersistence(auth, browserLocalPersistence).catch(() => {
        // ignore (private mode / blocked storage)
    });
}

export default app;