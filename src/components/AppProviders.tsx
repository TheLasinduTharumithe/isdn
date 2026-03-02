"use client";

import * as React from "react";
import { Toaster } from "sonner";
import { KBarProvider } from "kbar";

import FancyCursor from "@/components/FancyCursor";

type Props = { children: React.ReactNode };

export default function AppProviders({ children }: Props) {
    // KBar actions MUST be in a client file (uses window)
    const actions = React.useMemo(
        () => [
            {
                id: "go-home",
                name: "Go to Dashboard",
                keywords: "home dashboard",
                perform: () => (window.location.href = "/"),
                shortcut: ["g", "h"],
            },
            {
                id: "go-products",
                name: "Browse Products",
                keywords: "products shop",
                perform: () => (window.location.href = "/customer/products"),
                shortcut: ["g", "p"],
            },
            {
                id: "go-cart",
                name: "Open Cart",
                keywords: "cart checkout basket",
                perform: () => (window.location.href = "/customer/cart"),
                shortcut: ["g", "c"],
            },
            {
                id: "go-orders",
                name: "My Orders",
                keywords: "orders history",
                perform: () => (window.location.href = "/customer/orders"),
                shortcut: ["g", "o"],
            },
            {
                id: "go-ho",
                name: "HO Dashboard",
                keywords: "head office admin ho",
                perform: () => (window.location.href = "/ho"),
            },
        ],
        []
    );

    return (
        <KBarProvider actions={actions}>
            {/* Sonner global toast */}
            <Toaster
                richColors
                position="top-right"
                toastOptions={{
                    classNames: {
                        toast:
                            "bg-[#0b1020]/80 text-white border border-white/10 backdrop-blur-xl shadow-[0_20px_80px_-50px_rgba(0,0,0,0.85)]",
                        title: "text-white",
                        description: "text-white/70",
                    },
                }}
            />

            {/* Fancy cursor only on desktop pointers */}
            <div className="hidden [@media(pointer:fine)]:block">
                <FancyCursor />
            </div>

            {children}

            {/* Cursor hiding only for desktop mouse pointers */}
            <style>{`
        @media (pointer: fine) {
          body { cursor: none; }
        }
      `}</style>
        </KBarProvider>
    );
}