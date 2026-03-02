// src/app/layout.tsx
import type { Metadata } from "next";
import "./globals.css";

import Navbar from "@/components/Navbar";
import AppProviders from "@/components/AppProviders";

// ✅ IMPORTANT:
// Replace with your real deployed domain (NOT localhost).
const SITE_URL = "https://YOUR-DOMAIN.com";

export const metadata: Metadata = {
    metadataBase: new URL(SITE_URL),

    title: {
        default: "ISDN - IslandLink Sales Distribution Network",
        template: "%s • ISDN",
    },
    description: "Centralised Sales Distribution Management System",

    applicationName: "ISDN",
    authors: [{ name: "IslandLink" }],
    generator: "Next.js",
    referrer: "origin-when-cross-origin",

    // ✅ Favicon / icons (make sure these exist in /public)
    icons: {
        icon: "/favicon.ico",
        shortcut: "/favicon.ico",
        apple: "/apple-touch-icon.png", // optional
    },

    // ✅ Open Graph for WhatsApp / FB / LinkedIn previews
    openGraph: {
        title: "ISDN - IslandLink Sales Distribution Network",
        description: "Centralised Sales Distribution Management System",
        url: SITE_URL,
        siteName: "ISDN",
        type: "website",
        images: [
            {
                url: "/og.png", // ✅ must be in /public/og.png
                width: 1200,
                height: 630,
                alt: "ISDN - IslandLink Sales Distribution Network",
            },
        ],
    },

    // ✅ Twitter preview (also used by many apps)
    twitter: {
        card: "summary_large_image",
        title: "ISDN - IslandLink Sales Distribution Network",
        description: "Centralised Sales Distribution Management System",
        images: ["/og.png"],
    },

    // Optional: helps some clients
    robots: {
        index: true,
        follow: true,
    },
};

export default function RootLayout({
                                       children,
                                   }: {
    children: React.ReactNode;
}) {
    return (
        <html lang="en" suppressHydrationWarning>
        <body
            className={`
          min-h-screen antialiased
          bg-[#070b14] text-white
          selection:bg-cyan-400/30 selection:text-white
          [text-rendering:optimizeLegibility]
        `}
        >
        <AppProviders>
            {/* Global Background Effects */}
            <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
                {/* Base gradient */}
                <div className="absolute inset-0 bg-gradient-to-b from-[#050B18] via-[#070b14] to-black" />

                {/* Cyan glow */}
                <div className="absolute -top-40 left-[-10%] h-[620px] w-[620px] rounded-full bg-cyan-500/10 blur-[140px]" />

                {/* Indigo glow */}
                <div className="absolute bottom-[-220px] right-[-10%] h-[740px] w-[740px] rounded-full bg-indigo-500/10 blur-[160px]" />

                {/* Subtle radial highlight */}
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.05)_0%,transparent_72%)]" />

                {/* Subtle grid */}
                <div className="absolute inset-0 opacity-[0.08] [background-size:28px_28px] [background-image:linear-gradient(to_right,rgba(255,255,255,0.12)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.12)_1px,transparent_1px)]" />

                {/* Fine noise (CSS-only, no asset) */}
                <div
                    className="absolute inset-0 opacity-[0.08] mix-blend-soft-light"
                    style={{
                        backgroundImage:
                            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23n)' opacity='.35'/%3E%3C/svg%3E\")",
                    }}
                />
            </div>

            {/* Layout Wrapper */}
            <div className="relative flex min-h-screen flex-col">
                <Navbar />

                <main className="relative mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
                    {children}
                </main>

                <footer className="border-t border-white/5 px-4 py-4 text-center text-xs text-white/40">
                    © {new Date().getFullYear()} ISDN • Enterprise Distribution Platform
                </footer>
            </div>
        </AppProviders>
        </body>
        </html>
    );
}