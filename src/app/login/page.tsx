// src/app/login/page.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    GoogleAuthProvider,
    signInWithEmailAndPassword,
    signInWithPopup,
} from "firebase/auth";
import { motion, AnimatePresence } from "framer-motion";
import {
    ArrowRight,
    AtSign,
    Lock,
    Eye,
    EyeOff,
    ShieldCheck,
    Sparkles,
    AlertTriangle,
} from "lucide-react";

import { auth } from "@/lib/firebase";
import { getUserDoc } from "@/services/users.service";
import { redirectByRole } from "@/lib/auth";

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function parseAuthError(err: any) {
    const code = String(err?.code ?? "");
    if (code.includes("auth/invalid-credential") || code.includes("auth/wrong-password")) {
        return "Invalid email or password.";
    }
    if (code.includes("auth/user-not-found")) {
        return "No account found for this email.";
    }
    if (code.includes("auth/too-many-requests")) {
        return "Too many attempts. Try again later.";
    }
    if (code.includes("auth/popup-closed-by-user")) {
        return "Google sign-in popup was closed.";
    }
    if (code.includes("auth/cancelled-popup-request")) {
        return "Google sign-in was cancelled.";
    }
    if (code.includes("auth/popup-blocked")) {
        return "Popup blocked by the browser. Please allow popups and try again.";
    }
    return err?.message ?? "Login failed. Please try again.";
}

const fadeUp = {
    hidden: { opacity: 0, y: 14, filter: "blur(10px)" },
    show: { opacity: 1, y: 0, filter: "blur(0px)" },
};

const stagger = {
    hidden: {},
    show: { transition: { staggerChildren: 0.08 } },
};

function cxInput(hasError: boolean) {
    return cx(
        "w-full rounded-2xl border bg-white/[0.04] px-11 py-3 text-sm text-white/90",
        "border-white/10 placeholder:text-white/30 outline-none",
        "transition-colors motion-reduce:transition-none",
        "focus:border-white/20 focus:bg-white/[0.06]",
        hasError && "border-rose-300/30 focus:border-rose-300/40"
    );
}

function GoogleMark(props: React.SVGProps<SVGSVGElement>) {
    return (
        <svg viewBox="0 0 48 48" aria-hidden="true" {...props}>
            <path
                fill="#FFC107"
                d="M43.6 20.5H42V20H24v8h11.3C33.8 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.2 6.2 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z"
            />
            <path
                fill="#FF3D00"
                d="M6.3 14.7l6.6 4.8C14.7 15.2 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.2 6.2 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
            />
            <path
                fill="#4CAF50"
                d="M24 44c5.2 0 10-2 13.6-5.2l-6.3-5.2C29.4 35 26.8 36 24 36c-5.3 0-9.8-3.4-11.3-8.1l-6.6 5.1C9.4 39.7 16.1 44 24 44z"
            />
            <path
                fill="#1976D2"
                d="M43.6 20.5H42V20H24v8h11.3c-.7 2.1-2.1 3.9-4 5.1l.1.1 6.3 5.2C39.9 36.4 44 31.7 44 24c0-1.2-.1-2.3-.4-3.5z"
            />
        </svg>
    );
}

function Field({
                   label,
                   hint,
                   error,
                   icon: Icon,
                   right,
                   children,
               }: {
    label: string;
    hint?: string;
    error?: string | null;
    icon: React.ElementType;
    right?: React.ReactNode;
    children: React.ReactNode;
}) {
    return (
        <div className="space-y-1.5">
            <div className="flex items-end justify-between gap-3">
                <label className="text-xs font-medium text-white/70">{label}</label>
                {right}
            </div>

            <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/35">
          <Icon className="h-4 w-4" />
        </span>
                {children}
            </div>

            {hint ? <div className="text-xs text-white/40">{hint}</div> : null}
            {error ? <div className="text-xs text-rose-200">{error}</div> : null}
        </div>
    );
}

function ErrorBanner({ message }: { message: string }) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-5 rounded-2xl border border-rose-300/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-100"
        >
            <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 text-rose-200" />
                <div className="min-w-0">
                    <div className="font-semibold text-rose-50">Sign-in failed</div>
                    <div className="text-rose-100/80">{message}</div>
                </div>
            </div>
        </motion.div>
    );
}

/** ✅ Fix for build error: auth is typed as Auth | null in your project */
function requireAuth() {
    if (!auth) throw new Error("Firebase Auth is not initialized. Please refresh and try again.");
    return auth;
}

export default function LoginPage() {
    const router = useRouter();

    const [email, setEmail] = React.useState("");
    const [password, setPassword] = React.useState("");

    const [showPass, setShowPass] = React.useState(false);

    const [loading, setLoading] = React.useState(false);
    const [googleLoading, setGoogleLoading] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);

    const [touched, setTouched] = React.useState<{ email: boolean; password: boolean }>({
        email: false,
        password: false,
    });

    const emailErr =
        touched.email && !email.trim()
            ? "Email is required."
            : touched.email && !/^\S+@\S+\.\S+$/.test(email.trim())
                ? "Enter a valid email address."
                : null;

    const passErr =
        touched.password && !password.trim()
            ? "Password is required."
            : touched.password && password.trim().length < 6
                ? "Password must be at least 6 characters."
                : null;

    const hasFieldErrors = Boolean(emailErr || passErr);

    const redirectFromProfile = async (uid: string) => {
        const doc = await getUserDoc(uid);
        if (!doc?.role) {
            setError("User profile not found. Please register again.");
            return;
        }
        router.replace(redirectByRole(doc.role));
    };

    const onSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        setTouched({ email: true, password: true });

        if (!email.trim() || !password.trim()) {
            setError("Please enter email and password.");
            return;
        }
        if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
            setError("Please enter a valid email address.");
            return;
        }
        if (password.trim().length < 6) {
            setError("Password must be at least 6 characters.");
            return;
        }

        setLoading(true);
        try {
            const a = requireAuth();
            const cred = await signInWithEmailAndPassword(a, email.trim(), password);
            await redirectFromProfile(cred.user.uid);
        } catch (err: any) {
            setError(parseAuthError(err));
        } finally {
            setLoading(false);
        }
    };

    const onGoogleSignIn = async () => {
        setError(null);
        setGoogleLoading(true);
        try {
            const a = requireAuth();
            const provider = new GoogleAuthProvider();
            provider.setCustomParameters({ prompt: "select_account" });

            const cred = await signInWithPopup(a, provider);
            await redirectFromProfile(cred.user.uid);
        } catch (err: any) {
            setError(parseAuthError(err));
        } finally {
            setGoogleLoading(false);
        }
    };

    const busy = loading || googleLoading;

    return (
        <div className="relative mx-auto flex min-h-[calc(100vh-8rem)] max-w-md items-center">
            {/* ambient glow */}
            <div aria-hidden className="pointer-events-none absolute -top-24 left-8 h-72 w-72 rounded-full bg-cyan-400/10 blur-3xl" />
            <div aria-hidden className="pointer-events-none absolute -bottom-24 right-10 h-72 w-72 rounded-full bg-indigo-400/10 blur-3xl" />

            <motion.div
                initial="hidden"
                animate="show"
                variants={stagger}
                className={cx(
                    "relative w-full overflow-hidden rounded-3xl border border-white/10",
                    "bg-black/30 shadow-[0_24px_80px_-50px_rgba(0,0,0,0.85)] backdrop-blur-2xl",
                    "p-6 sm:p-8"
                )}
            >
                {/* subtle gradient overlay */}
                <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/[0.07] via-transparent to-white/[0.03]" />

                {/* Header */}
                <motion.div variants={fadeUp} className="relative space-y-2">
                    <div className="inline-flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
              <ShieldCheck className="h-5 w-5 text-cyan-200/90" />
            </span>
                        <div>
                            <h1 className="text-xl font-semibold text-slate-50 sm:text-2xl">Welcome back</h1>
                            <p className="text-sm text-slate-300/80">Sign in to access your ISDN dashboard.</p>
                        </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-white/75">
              <Sparkles className="h-4 w-4 text-white/70" />
              Premium Access
            </span>
                        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-white/75">
              <ShieldCheck className="h-4 w-4 text-white/70" />
              Role-based Redirect
            </span>
                    </div>
                </motion.div>

                <AnimatePresence>{error ? <ErrorBanner message={error} /> : null}</AnimatePresence>

                {/* Google */}
                <motion.div variants={fadeUp} className="relative mt-6">
                    <button
                        type="button"
                        onClick={onGoogleSignIn}
                        disabled={busy}
                        className={cx(
                            "group relative inline-flex w-full items-center justify-center gap-3 rounded-2xl border px-4 py-3 text-sm font-semibold",
                            "border-white/10 bg-white/[0.04] text-white/90 hover:bg-white/[0.07]",
                            "transition-colors motion-reduce:transition-none",
                            busy && "cursor-not-allowed opacity-60"
                        )}
                    >
                        {googleLoading ? (
                            <>
                                <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white/80" />
                                Signing in with Google…
                            </>
                        ) : (
                            <>
                <span className="grid h-7 w-7 place-items-center rounded-xl border border-white/10 bg-white/[0.05]">
                  <GoogleMark className="h-5 w-5" />
                </span>
                                Continue with Google
                            </>
                        )}
                    </button>

                    <div className="my-6 flex items-center gap-3">
                        <div className="h-px flex-1 bg-white/10" />
                        <span className="text-xs text-slate-300/70">or sign in with email</span>
                        <div className="h-px flex-1 bg-white/10" />
                    </div>
                </motion.div>

                {/* Form */}
                <motion.form variants={fadeUp} onSubmit={onSubmit} className="relative space-y-4">
                    <Field label="Email" hint="Use the email you registered with." error={emailErr} icon={AtSign}>
                        <input
                            id="email"
                            type="email"
                            className={cxInput(Boolean(emailErr))}
                            placeholder="you@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                            autoComplete="email"
                            inputMode="email"
                        />
                    </Field>

                    <Field
                        label="Password"
                        hint="Minimum 6 characters."
                        error={passErr}
                        icon={Lock}
                        right={
                            <button
                                type="button"
                                onClick={() => setShowPass((v) => !v)}
                                className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-semibold text-white/75 hover:bg-white/[0.07] transition-colors motion-reduce:transition-none"
                            >
                                {showPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                                {showPass ? "Hide" : "Show"}
                            </button>
                        }
                    >
                        <input
                            id="password"
                            type={showPass ? "text" : "password"}
                            className={cxInput(Boolean(passErr))}
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                            autoComplete="current-password"
                        />
                    </Field>

                    <motion.button
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.99 }}
                        transition={{ type: "spring", stiffness: 420, damping: 28 }}
                        type="submit"
                        className={cx(
                            "group inline-flex w-full items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold",
                            "border-white/10 bg-white/[0.08] text-white hover:bg-white/[0.12]",
                            "shadow-[0_18px_50px_-35px_rgba(0,0,0,0.8)]",
                            "transition-colors motion-reduce:transition-none",
                            (busy || hasFieldErrors) && "cursor-not-allowed opacity-60 hover:bg-white/[0.08]"
                        )}
                        disabled={busy || hasFieldErrors}
                    >
                        {loading ? (
                            <>
                                <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white/80" />
                                Signing in…
                            </>
                        ) : (
                            <>
                                Sign in
                                <ArrowRight className="h-4 w-4 text-white/80 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                            </>
                        )}
                    </motion.button>
                </motion.form>

                {/* Footer */}
                <motion.div variants={fadeUp} className="relative mt-6 text-center text-sm text-slate-300/80">
                    Don&apos;t have an account?{" "}
                    <Link href="/register" className="font-semibold text-slate-100 hover:underline">
                        Create one
                    </Link>
                    <div className="mt-4 text-center text-xs text-slate-400">
                        By continuing, you agree to the ISDN platform access policies.
                    </div>
                </motion.div>
            </motion.div>
        </div>
    );
}