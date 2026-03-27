// src/app/layout.tsx
import type { Metadata } from "next";
import "./globals.css";

import Navbar from "@/components/Navbar";
import AppProviders from "@/components/AppProviders";

const SITE_URL = "https://your-domain.com";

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

    icons: {
        icon: "/favicon.ico",
        shortcut: "/favicon.ico",
        apple: "/apple-touch-icon.png",
    },

    openGraph: {
        title: "ISDN - IslandLink Sales Distribution Network",
        description: "Centralised Sales Distribution Management System",
        url: SITE_URL,
        siteName: "ISDN",
        type: "website",
        images: [
            {
                url: "/og.png",
                width: 1200,
                height: 630,
                alt: "ISDN",
            },
        ],
    },

    twitter: {
        card: "summary_large_image",
        title: "ISDN - IslandLink Sales Distribution Network",
        description: "Centralised Sales Distribution Management System",
        images: ["/og.png"],
    },

    robots: {
        index: true,
        follow: true,
    },
};

export default function RootLayout({
                                       children,
                                   }: Readonly<{ children: React.ReactNode }>) {
    return (
        <html lang="en" suppressHydrationWarning>
        <body
            className="
        min-h-screen overflow-x-hidden antialiased
        bg-[#070b14] text-white
        selection:bg-cyan-400/30 selection:text-white
        [text-rendering:optimizeLegibility]
      "
        >
        <AppProviders>
            {/* 🔥 Premium Cursor */}

            {/* 🔥 GLOBAL BACKGROUND SYSTEM */}
            <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">

                {/* Base gradient */}
                <div className="absolute inset-0 bg-[linear-gradient(180deg,#040812_0%,#070b14_50%,#02050a_100%)]" />

                {/* Animated glow layer */}
                <div className="absolute inset-0 opacity-70">
                    <div className="absolute -top-40 left-[-10%] h-[600px] w-[600px] rounded-full bg-cyan-400/10 blur-[140px] animate-pulse" />
                    <div className="absolute bottom-[-220px] right-[-10%] h-[720px] w-[720px] rounded-full bg-indigo-500/10 blur-[160px] animate-pulse" />
                </div>

                {/* Light beam */}
                <div className="absolute right-[-10%] top-[-10%] h-[400px] w-[400px] rounded-full bg-cyan-300/6 blur-[120px]" />

                {/* Center highlight */}
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.06)_0%,transparent_70%)]" />

                {/* Premium grid */}
                <div className="absolute inset-0 opacity-[0.07] [background-size:26px_26px] [background-image:linear-gradient(to_right,rgba(255,255,255,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.08)_1px,transparent_1px)]" />

                {/* Noise texture */}
                <div
                    className="absolute inset-0 opacity-[0.06] mix-blend-soft-light"
                    style={{
                        backgroundImage:
                            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23n)' opacity='.3'/%3E%3C/svg%3E\")",
                    }}
                />

                {/* Vignette */}
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_40%,rgba(0,0,0,0.4)_100%)]" />
            </div>

            {/* 🔥 MAIN LAYOUT */}
            <div className="relative flex min-h-screen flex-col">

                {/* Top glass overlay */}
                <div className="pointer-events-none fixed inset-x-0 top-0 z-30 h-24 bg-gradient-to-b from-black/30 via-black/10 to-transparent backdrop-blur-md" />

                {/* Navbar */}
                <Navbar />

                {/* Content */}
                <main className="relative mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
                    {children}
                </main>

                {/* Footer */}
                <footer className="relative mt-auto border-t border-white/10 bg-white/[0.02] backdrop-blur-xl">
                    <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 text-xs text-white/50">
                        <span>© {new Date().getFullYear()} ISDN</span>
                        <span className="hidden sm:block">
                                    Enterprise Distribution Platform
                                </span>
                    </div>
                </footer>
            </div>
        </AppProviders>
        </body>
        </html>
    );
}