// tailwind.config.ts
import type { Config } from "tailwindcss";

const config: Config = {
    content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],

    theme: {
        extend: {
            colors: {
                // ISDN Neutral Enterprise Palette
                primary: {
                    DEFAULT: "#0F172A", // dark slate
                    foreground: "#FFFFFF",
                },
                secondary: {
                    DEFAULT: "#F1F5F9",
                    foreground: "#0F172A",
                },
                accent: {
                    DEFAULT: "#2563EB", // blue-600
                    foreground: "#FFFFFF",
                },
                success: "#16A34A",
                warning: "#F59E0B",
                danger: "#DC2626",
            },

            borderRadius: {
                xl: "14px",
                "2xl": "18px",
                "3xl": "24px",
            },

            boxShadow: {
                soft: "0 4px 20px rgba(0,0,0,0.05)",
                glass: "0 8px 32px rgba(0,0,0,0.08)",
            },

            backdropBlur: {
                xs: "2px",
            },

            fontFamily: {
                sans: ["Inter", "system-ui", "sans-serif"],
            },
        },
    },

    plugins: [],
};

export default config;