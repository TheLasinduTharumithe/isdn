"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    GoogleAuthProvider,
    createUserWithEmailAndPassword,
    signInWithPopup,
} from "firebase/auth";
import { motion, AnimatePresence } from "framer-motion";
import {
    ArrowRight,
    AtSign,
    BadgeCheck,
    Building2,
    CheckCircle2,
    Eye,
    EyeOff,
    IdCard,
    Lock,
    ShieldCheck,
    Sparkles,
    Store,
    Truck,
    AlertTriangle,
    Camera,
    X,
} from "lucide-react";

import { auth } from "@/lib/firebase";
import {
    createUserDoc,
    getUserDoc,
    setMyAvatarFromFile,
} from "@/services/users.service";
import { redirectByRole } from "@/lib/auth";
import type { Role } from "@/types";

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

function isEmail(v: string) {
    return /^\S+@\S+\.\S+$/.test(v.trim());
}

function initials(name?: string) {
    const parts = (name || "").trim().split(/\s+/).filter(Boolean);
    const a = parts[0]?.[0] ?? "U";
    const b = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? "" : "";
    return (a + b).toUpperCase();
}

function parseAuthError(err: any) {
    const code = String(err?.code ?? "");
    if (code.includes("auth/email-already-in-use"))
        return "This email is already registered. Please login.";
    if (code.includes("auth/invalid-email")) return "Invalid email address.";
    if (code.includes("auth/weak-password"))
        return "Password is too weak. Use at least 6 characters.";
    if (code.includes("auth/popup-closed-by-user"))
        return "Google sign-in popup was closed.";
    if (code.includes("auth/cancelled-popup-request"))
        return "Google sign-in was cancelled.";
    if (code.includes("auth/popup-blocked"))
        return "Popup blocked by the browser. Please allow popups and try again.";
    if (String(err?.message ?? "").includes("Unsupported field value: undefined")) {
        return "Registration failed due to an invalid profile field. Please try again (fixed rdcId handling).";
    }
    return err?.message ?? "Registration failed. Please try again.";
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
                    <div className="font-semibold text-rose-50">Registration failed</div>
                    <div className="text-rose-100/80">{message}</div>
                </div>
            </div>
        </motion.div>
    );
}

const ROLE_CARDS: Array<{
    value: Role;
    label: string;
    hint: string;
    icon: React.ElementType;
}> = [
    { value: "customer", label: "Customer (Retailer)", hint: "Browse products and place orders.", icon: Store },
    { value: "rdc", label: "RDC Staff", hint: "Approve & pack orders, manage inventory.", icon: Building2 },
    { value: "logistics", label: "Logistics", hint: "Manage deliveries and live tracking.", icon: Truck },
    { value: "ho", label: "Head Office", hint: "Analytics, users, and product management.", icon: BadgeCheck },
];

export default function RegisterPage() {
    const router = useRouter();

    const [name, setName] = React.useState("");
    const [email, setEmail] = React.useState("");
    const [password, setPassword] = React.useState("");

    const [showPass, setShowPass] = React.useState(false);

    const [role, setRole] = React.useState<Role>("customer");
    const [rdcId, setRdcId] = React.useState("");

    // avatar
    const [avatarFile, setAvatarFile] = React.useState<File | null>(null);
    const [avatarPreview, setAvatarPreview] = React.useState<string | null>(null);
    const [avatarBusy, setAvatarBusy] = React.useState(false);
    const fileRef = React.useRef<HTMLInputElement | null>(null);

    const [loading, setLoading] = React.useState(false);
    const [googleLoading, setGoogleLoading] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);

    const [touched, setTouched] = React.useState({
        name: false,
        email: false,
        password: false,
        role: false,
        rdcId: false,
    });

    const needsRdc = role === "rdc" || role === "logistics";
    const roleMeta = ROLE_CARDS.find((r) => r.value === role);

    const nameErr =
        touched.name && !name.trim()
            ? "Full name is required."
            : touched.name && name.trim().length < 2
                ? "Please enter a valid name."
                : null;

    const emailErr =
        touched.email && !email.trim()
            ? "Email is required."
            : touched.email && !isEmail(email)
                ? "Enter a valid email address."
                : null;

    const passwordErr =
        touched.password && !password.trim()
            ? "Password is required."
            : touched.password && password.trim().length < 6
                ? "Password must be at least 6 characters."
                : null;

    const rdcErr =
        needsRdc && touched.rdcId && !rdcId.trim()
            ? "RDC ID is required for this role."
            : needsRdc && touched.rdcId && rdcId.trim().length < 2
                ? "Enter a valid RDC ID."
                : null;

    const hasFieldErrors = Boolean(nameErr || emailErr || passwordErr || rdcErr);
    const busy = loading || googleLoading || avatarBusy;

    React.useEffect(() => {
        if (!avatarFile) {
            setAvatarPreview(null);
            return;
        }
        const url = URL.createObjectURL(avatarFile);
        setAvatarPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [avatarFile]);

    function buildProfilePayload(args: {
        uid: string;
        name: string;
        email: string;
        role: Role;
        rdcId: string;
    }) {
        const base = {
            name: args.name.trim(),
            email: args.email.trim(),
            role: args.role,
        } as { name: string; email: string; role: Role; rdcId?: string };

        if ((args.role === "rdc" || args.role === "logistics") && args.rdcId.trim()) {
            base.rdcId = args.rdcId.trim();
        }

        return base;
    }

    async function ensureUserDoc(
        uid: string,
        payload: { name: string; email: string; role: Role; rdcId?: string }
    ) {
        const existing = await getUserDoc(uid);
        if (existing?.role) return existing;

        const safePayload = Object.fromEntries(
            Object.entries(payload).filter(([, v]) => v !== undefined)
        ) as typeof payload;

        await createUserDoc(uid, safePayload as any);
        return await getUserDoc(uid);
    }

    async function maybeUploadAvatar(uid: string) {
        if (!avatarFile) return;

        setAvatarBusy(true);
        try {
            await setMyAvatarFromFile(uid, avatarFile, { size: 192, quality: 0.82 });
        } finally {
            setAvatarBusy(false);
        }
    }

    const onSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        setTouched({ name: true, email: true, password: true, role: true, rdcId: true });

        if (!name.trim() || !email.trim() || !password.trim()) {
            setError("Please fill all required fields.");
            return;
        }
        if (!isEmail(email)) {
            setError("Please enter a valid email address.");
            return;
        }
        if (password.trim().length < 6) {
            setError("Password must be at least 6 characters.");
            return;
        }
        if (needsRdc && !rdcId.trim()) {
            setError("Please enter your RDC ID.");
            return;
        }

        setLoading(true);
        try {
            const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
            const uid = cred.user.uid;

            const payload = buildProfilePayload({ uid, name, email, role, rdcId });
            const doc = await ensureUserDoc(uid, payload);

            await maybeUploadAvatar(uid);

            router.replace(redirectByRole((doc?.role ?? role) as Role));
        } catch (err: any) {
            setError(parseAuthError(err));
        } finally {
            setLoading(false);
        }
    };

    const onGoogleSignUp = async () => {
        setError(null);
        setGoogleLoading(true);

        try {
            const provider = new GoogleAuthProvider();
            provider.setCustomParameters({ prompt: "select_account" });

            const cred = await signInWithPopup(auth, provider);
            const u = cred.user;

            const payload = buildProfilePayload({
                uid: u.uid,
                name: (u.displayName ?? name ?? "User").trim() || "User",
                email: (u.email ?? email ?? "").trim(),
                role,
                rdcId,
            });

            const doc = await ensureUserDoc(u.uid, payload);

            await maybeUploadAvatar(u.uid);

            router.replace(redirectByRole((doc?.role ?? role) as Role));
        } catch (err: any) {
            setError(parseAuthError(err));
        } finally {
            setGoogleLoading(false);
        }
    };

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
                <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/[0.07] via-transparent to-white/[0.03]" />

                {/* Header */}
                <motion.div variants={fadeUp} className="relative flex items-start gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
            <ShieldCheck className="h-5 w-5 text-cyan-200/90" />
          </span>
                    <div className="space-y-1">
                        <h1 className="text-xl font-semibold text-slate-50 sm:text-2xl">Create your account</h1>
                        <p className="text-sm text-slate-300/80">
                            Register to access ISDN with role-based dashboards.
                        </p>
                    </div>
                </motion.div>

                <AnimatePresence>{error ? <ErrorBanner message={error} /> : null}</AnimatePresence>

                {/* Google */}
                <motion.div variants={fadeUp} className="relative mt-6">
                    <button
                        type="button"
                        onClick={onGoogleSignUp}
                        disabled={busy}
                        className={cx(
                            "group inline-flex w-full items-center justify-center gap-3 rounded-2xl border px-4 py-3 text-sm font-semibold",
                            "border-white/10 bg-white/[0.04] text-white/90 hover:bg-white/[0.07]",
                            "transition-colors motion-reduce:transition-none",
                            busy && "cursor-not-allowed opacity-60"
                        )}
                    >
                        {googleLoading ? (
                            <>
                                <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white/80" />
                                Continue with Google…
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
                        <span className="text-xs text-slate-300/70">or create with email</span>
                        <div className="h-px flex-1 bg-white/10" />
                    </div>
                </motion.div>

                {/* Form */}
                <motion.form variants={fadeUp} onSubmit={onSubmit} className="relative space-y-4">
                    {/* Avatar */}
                    <div className="space-y-2">
                        <label className="text-xs font-medium text-white/70">Profile photo (optional)</label>

                        <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                            <div className="relative h-14 w-14 overflow-hidden rounded-2xl border border-white/10 bg-black/20">
                                {avatarPreview ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img src={avatarPreview} alt="Avatar preview" className="h-full w-full object-cover" />
                                ) : (
                                    <div className="grid h-full w-full place-items-center text-sm font-semibold text-slate-100">
                                        {initials(name || "User")}
                                    </div>
                                )}

                                {avatarBusy ? (
                                    <div className="absolute inset-0 grid place-items-center bg-black/40">
                                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white/90" />
                                    </div>
                                ) : null}
                            </div>

                            <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 text-sm font-semibold text-white/90">
                                    <Camera className="h-4 w-4 text-cyan-200/90" />
                                    Upload image
                                </div>
                                <div className="mt-1 text-xs text-white/45">
                                    Compressed to WebP and stored in Firestore (no Storage).
                                </div>

                                <div className="mt-3 flex flex-wrap gap-2">
                                    <input
                                        ref={fileRef}
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) => {
                                            const f = e.currentTarget.files?.[0] ?? null;
                                            setAvatarFile(f);
                                            e.currentTarget.value = "";
                                        }}
                                    />

                                    <button
                                        type="button"
                                        className={cx(
                                            "inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold",
                                            "border-white/10 bg-white/[0.04] text-white/90 hover:bg-white/[0.07]",
                                            "transition-colors motion-reduce:transition-none",
                                            busy && "cursor-not-allowed opacity-60"
                                        )}
                                        onClick={() => fileRef.current?.click()}
                                        disabled={busy}
                                    >
                                        <Camera className="h-4 w-4" />
                                        Choose
                                    </button>

                                    {avatarFile ? (
                                        <button
                                            type="button"
                                            className={cx(
                                                "inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold",
                                                "border-white/10 bg-white/[0.04] text-white/90 hover:bg-white/[0.07]",
                                                "transition-colors motion-reduce:transition-none",
                                                busy && "cursor-not-allowed opacity-60"
                                            )}
                                            onClick={() => setAvatarFile(null)}
                                            disabled={busy}
                                        >
                                            <X className="h-4 w-4" />
                                            Remove
                                        </button>
                                    ) : null}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Name */}
                    <Field label="Full name" hint="This name appears on your profile." error={nameErr} icon={IdCard}>
                        <input
                            id="name"
                            className={cxInput(Boolean(nameErr))}
                            placeholder="Your name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                            autoComplete="name"
                        />
                    </Field>

                    {/* Email */}
                    <Field label="Email" hint="Use a valid email for account recovery." error={emailErr} icon={AtSign}>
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

                    {/* Password */}
                    <Field
                        label="Password"
                        hint="Minimum 6 characters. Use a strong password."
                        error={passwordErr}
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
                            className={cxInput(Boolean(passwordErr))}
                            placeholder="At least 6 characters"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                            autoComplete="new-password"
                        />
                    </Field>

                    {/* Role selector (premium cards) */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <label className="text-xs font-medium text-white/70">Role</label>
                            <span className="text-[11px] text-white/45">
                Determines your dashboard access
              </span>
                        </div>

                        <div className="grid gap-2">
                            {ROLE_CARDS.map((r) => {
                                const active = role === r.value;
                                const Icon = r.icon;

                                return (
                                    <motion.button
                                        key={r.value}
                                        type="button"
                                        onClick={() => {
                                            setRole(r.value);
                                            setTouched((t) => ({ ...t, role: true }));
                                            if (r.value !== "rdc" && r.value !== "logistics") setRdcId("");
                                        }}
                                        whileHover={{ y: -1 }}
                                        whileTap={{ scale: 0.99 }}
                                        transition={{ type: "spring", stiffness: 420, damping: 28 }}
                                        className={cx(
                                            "text-left rounded-2xl border p-4",
                                            "bg-white/[0.04] hover:bg-white/[0.06]",
                                            "transition-colors motion-reduce:transition-none",
                                            active ? "border-white/25" : "border-white/10"
                                        )}
                                        aria-pressed={active}
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex items-start gap-3">
                        <span
                            className={cx(
                                "grid h-10 w-10 place-items-center rounded-2xl border",
                                active
                                    ? "border-white/20 bg-white/[0.08] text-cyan-200"
                                    : "border-white/10 bg-white/[0.05] text-white/80"
                            )}
                        >
                          <Icon className="h-5 w-5" />
                        </span>

                                                <div className="min-w-0">
                                                    <div className="text-sm font-semibold text-white/90">{r.label}</div>
                                                    <div className="mt-1 text-xs text-white/50">{r.hint}</div>
                                                </div>
                                            </div>

                                            <span
                                                className={cx(
                                                    "mt-1 inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-semibold",
                                                    active
                                                        ? "border-emerald-300/20 bg-emerald-500/10 text-emerald-100"
                                                        : "border-white/10 bg-white/[0.03] text-white/60"
                                                )}
                                            >
                        {active ? (
                            <>
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Selected
                            </>
                        ) : (
                            <>
                                <Sparkles className="h-3.5 w-3.5" />
                                Choose
                            </>
                        )}
                      </span>
                                        </div>
                                    </motion.button>
                                );
                            })}
                        </div>

                        <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
                            <div className="flex items-start gap-2">
                                <ShieldCheck className="mt-0.5 h-4 w-4 text-cyan-200/90" />
                                <div>
                                    <div className="text-xs font-semibold text-white/80">Selected role</div>
                                    <div className="mt-0.5 text-xs text-white/45">{roleMeta?.hint}</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* RDC ID (animated reveal) */}
                    <AnimatePresence initial={false}>
                        {needsRdc ? (
                            <motion.div
                                initial={{ opacity: 0, y: 10, height: 0 }}
                                animate={{ opacity: 1, y: 0, height: "auto" }}
                                exit={{ opacity: 0, y: 10, height: 0 }}
                                transition={{ duration: 0.25, ease: "easeOut" }}
                            >
                                <Field
                                    label="RDC ID"
                                    hint="Use a simple ID like: west, south, north, east, central."
                                    error={rdcErr}
                                    icon={Building2}
                                >
                                    <input
                                        id="rdcId"
                                        className={cxInput(Boolean(rdcErr))}
                                        placeholder="e.g., west | south | north | east | central"
                                        value={rdcId}
                                        onChange={(e) => setRdcId(e.target.value)}
                                        onBlur={() => setTouched((t) => ({ ...t, rdcId: true }))}
                                    />
                                </Field>
                            </motion.div>
                        ) : null}
                    </AnimatePresence>

                    {/* Submit */}
                    <motion.button
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.99 }}
                        transition={{ type: "spring", stiffness: 420, damping: 28 }}
                        type="submit"
                        disabled={busy || hasFieldErrors}
                        className={cx(
                            "group inline-flex w-full items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold",
                            "border-white/10 bg-white/[0.08] text-white hover:bg-white/[0.12]",
                            "shadow-[0_18px_50px_-35px_rgba(0,0,0,0.8)]",
                            "transition-colors motion-reduce:transition-none",
                            (busy || hasFieldErrors) && "cursor-not-allowed opacity-60 hover:bg-white/[0.08]"
                        )}
                    >
                        {loading ? (
                            <>
                                <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white/80" />
                                Creating…
                            </>
                        ) : (
                            <>
                                Create account
                                <ArrowRight className="h-4 w-4 text-white/80 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                            </>
                        )}
                    </motion.button>

                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
                        <div className="flex items-start gap-2">
                            <ShieldCheck className="mt-0.5 h-4 w-4 text-white/70" />
                            <div className="text-xs text-white/55">
                                Your access is protected. After signup, you’ll be redirected automatically to your role dashboard.
                            </div>
                        </div>
                    </div>
                </motion.form>

                {/* Bottom links */}
                <motion.div variants={fadeUp} className="relative mt-6 text-center text-sm text-slate-300/80">
                    Already have an account?{" "}
                    <Link href="/login" className="font-semibold text-slate-100 hover:underline">
                        Login
                    </Link>
                    <div className="mt-4 text-center text-xs text-slate-400">
                        By registering, you agree to the ISDN platform access policies.
                    </div>
                </motion.div>
            </motion.div>
        </div>
    );
}