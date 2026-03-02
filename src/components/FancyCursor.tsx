"use client";

import * as React from "react";
import { motion, useMotionValue, useSpring, useReducedMotion } from "framer-motion";

type FancyCursorProps = {
    enabled?: boolean;
    dotSize?: number;  // px
    haloSize?: number; // px
};

function isTouchDevice() {
    if (typeof window === "undefined") return true;
    return "ontouchstart" in window || navigator.maxTouchPoints > 0;
}

function matchesInteractive(el: Element | null) {
    if (!el) return false;
    // A good, practical selector list for "interactive" UI
    return Boolean(
        el.closest(
            [
                "a",
                "button",
                "input",
                "select",
                "textarea",
                "[role='button']",
                "[data-cursor='interactive']",
                "[data-cursor='hover']",
                "[tabindex]:not([tabindex='-1'])",
            ].join(",")
        )
    );
}

export default function FancyCursor({
                                        enabled = true,
                                        dotSize = 10,
                                        haloSize = 46,
                                    }: FancyCursorProps) {
    const reduce = useReducedMotion();

    const x = useMotionValue(-100);
    const y = useMotionValue(-100);

    const sx = useSpring(x, { stiffness: 900, damping: 45, mass: 0.55 });
    const sy = useSpring(y, { stiffness: 900, damping: 45, mass: 0.55 });

    const [isTouch, setIsTouch] = React.useState(false);
    const [isInside, setIsInside] = React.useState(true);
    const [isDown, setIsDown] = React.useState(false);
    const [isHoveringInteractive, setIsHoveringInteractive] = React.useState(false);
    const [idle, setIdle] = React.useState(false);

    React.useEffect(() => {
        setIsTouch(isTouchDevice());
    }, []);

    React.useEffect(() => {
        if (!enabled || isTouch || reduce) return;

        let idleTimer: any = null;
        const setIdleSoon = () => {
            setIdle(false);
            if (idleTimer) clearTimeout(idleTimer);
            idleTimer = setTimeout(() => setIdle(true), 1200);
        };

        const onMove = (e: MouseEvent) => {
            x.set(e.clientX);
            y.set(e.clientY);

            // detect hover state
            const target = e.target as Element | null;
            setIsHoveringInteractive(matchesInteractive(target));

            setIdleSoon();
        };

        const onDown = () => setIsDown(true);
        const onUp = () => setIsDown(false);

        const onEnter = () => setIsInside(true);
        const onLeave = () => setIsInside(false);

        window.addEventListener("mousemove", onMove, { passive: true });
        window.addEventListener("mousedown", onDown, { passive: true });
        window.addEventListener("mouseup", onUp, { passive: true });
        window.addEventListener("mouseenter", onEnter, { passive: true });
        window.addEventListener("mouseleave", onLeave, { passive: true });

        setIdleSoon();

        return () => {
            if (idleTimer) clearTimeout(idleTimer);
            window.removeEventListener("mousemove", onMove);
            window.removeEventListener("mousedown", onDown);
            window.removeEventListener("mouseup", onUp);
            window.removeEventListener("mouseenter", onEnter);
            window.removeEventListener("mouseleave", onLeave);
        };
    }, [enabled, isTouch, reduce, x, y]);

    if (!enabled || isTouch || reduce) return null;

    // Premium behaviors
    const haloScale = isHoveringInteractive ? 1.25 : 1;
    const dotScale = isHoveringInteractive ? 1.15 : 1;

    const pressScale = isDown ? 0.85 : 1;

    const opacity = !isInside ? 0 : idle ? 0.35 : 1;

    return (
        <>
            {/* Outer glow (very soft) */}
            <motion.div
                aria-hidden
                className="pointer-events-none fixed left-0 top-0 z-[9997] rounded-full mix-blend-screen"
                style={{
                    x: sx,
                    y: sy,
                    translateX: "-50%",
                    translateY: "-50%",
                    width: haloSize * 2.2,
                    height: haloSize * 2.2,
                    opacity: opacity * 0.45,
                    filter: "blur(20px)",
                    background:
                        "radial-gradient(circle, rgba(34,211,238,0.18) 0%, rgba(34,211,238,0.06) 35%, rgba(0,0,0,0) 70%)",
                    transform: `translate(-50%,-50%) scale(${haloScale * pressScale})`,
                }}
            />

            {/* Halo ring (glass) */}
            <motion.div
                aria-hidden
                className="pointer-events-none fixed left-0 top-0 z-[9998] rounded-full mix-blend-screen"
                style={{
                    x: sx,
                    y: sy,
                    translateX: "-50%",
                    translateY: "-50%",
                    width: haloSize,
                    height: haloSize,
                    opacity,
                    transform: `translate(-50%,-50%) scale(${haloScale * pressScale})`,
                    border: "1px solid rgba(255,255,255,0.14)",
                    background:
                        "linear-gradient(180deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.04) 55%, rgba(255,255,255,0.02) 100%)",
                    backdropFilter: "blur(12px)",
                    boxShadow:
                        "0 18px 60px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.18)",
                }}
            />

            {/* Dot (crisp) */}
            <motion.div
                aria-hidden
                className="pointer-events-none fixed left-0 top-0 z-[9999] rounded-full mix-blend-screen"
                style={{
                    x: sx,
                    y: sy,
                    translateX: "-50%",
                    translateY: "-50%",
                    width: dotSize,
                    height: dotSize,
                    opacity,
                    transform: `translate(-50%,-50%) scale(${dotScale * pressScale})`,
                    background:
                        "radial-gradient(circle at 35% 35%, rgba(255,255,255,0.9) 0%, rgba(34,211,238,0.95) 40%, rgba(34,211,238,0.65) 70%)",
                    boxShadow:
                        "0 0 0 1px rgba(255,255,255,0.12), 0 10px 30px rgba(34,211,238,0.18)",
                }}
            />
        </>
    );
}