"use client";

import { useEffect, useRef, type ReactNode } from "react";
import "./home-ai-matching.css";

const ORBIT_DURATION = 60_000;
const ORBIT_STEPS = 120;

/** Native keyframes are calculated only on resize, never in a React render loop. */
function orbitFrames(
    index: number,
    count: number,
    width: number,
    height: number,
    style: CSSStyleDeclaration,
): Keyframe[] {
    const radiusX = width * Number(style.getPropertyValue("--orbit-rx"));
    const radiusY = height * Number(style.getPropertyValue("--orbit-ry"));
    const centerOffset =
        height * (Number(style.getPropertyValue("--orbit-cy")) - 0.5);
    const tilt =
        (parseFloat(style.getPropertyValue("--orbit-tilt")) * Math.PI) / 180;
    const phase = (-Math.PI * 5) / 6 + (index * Math.PI * 2) / count;

    return Array.from({ length: ORBIT_STEPS + 1 }, (_, step) => {
        const angle = phase + (step / ORBIT_STEPS) * Math.PI * 2;
        const depth = (Math.sin(angle) + 1) / 2;
        const clarity = Math.min(1, depth * 2);
        const x =
            Math.cos(angle) * radiusX * Math.cos(tilt) -
            Math.sin(angle) * radiusY * Math.sin(tilt);
        const y =
            Math.cos(angle) * radiusX * Math.sin(tilt) +
            Math.sin(angle) * radiusY * Math.cos(tilt) +
            centerOffset;
        return {
            offset: step / ORBIT_STEPS,
            transform: `translate(-50%, -50%) translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${(0.72 + depth * 0.28).toFixed(3)})`,
            opacity: 0.4 + clarity * 0.6,
            filter: `blur(${(1.6 * (1 - clarity) ** 2).toFixed(2)}px)`,
            zIndex: Math.round(1 + depth * 6),
        };
    });
}

export function HomeAiOrbit({ children }: { children: ReactNode }) {
    const hostRef = useRef<HTMLDivElement>(null);
    const elapsedRef = useRef(0);

    useEffect(() => {
        const host = hostRef.current;
        if (!host) return;
        const cards = Array.from(
            host.querySelectorAll<HTMLElement>("[data-orbit-card]"),
        );
        const reducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
        );
        let animations: Animation[] = [];
        let visible = false;
        let focused =
            host.contains(document.activeElement) &&
            !document.activeElement?.closest("[data-motion-toggle]");
        let hoveredCard = false;
        let previousSize = "";

        function syncPlayback() {
            const running =
                visible &&
                !document.hidden &&
                !focused &&
                !hoveredCard &&
                !reducedMotion.matches;
            host!.dataset.running = String(running);
            for (const animation of animations) {
                if (running) animation.play();
                else animation.pause();
            }
        }

        function clearAnimations() {
            if (animations[0])
                elapsedRef.current = Number(animations[0].currentTime ?? 0);
            for (const animation of animations) animation.cancel();
            animations = [];
        }

        function resize() {
            const { width, height } = host!.getBoundingClientRect();
            const size = `${width}:${height}:${reducedMotion.matches}`;
            if (size === previousSize) return;
            previousSize = size;
            clearAnimations();
            const canAnimate =
                !reducedMotion.matches && typeof host!.animate === "function";
            host!.dataset.orbitReady = String(canAnimate);
            if (canAnimate) {
                const style = getComputedStyle(host!);
                animations = cards.map((card, index) => {
                    const animation = card.animate(
                        orbitFrames(index, cards.length, width, height, style),
                        {
                            duration: ORBIT_DURATION,
                            iterations: Infinity,
                            easing: "linear",
                        },
                    );
                    animation.pause();
                    animation.currentTime = elapsedRef.current;
                    return animation;
                });
            }
            syncPlayback();
        }

        const intersection = new IntersectionObserver(
            ([entry]) => {
                visible = entry.isIntersecting;
                syncPlayback();
            },
            { threshold: 0.08 },
        );
        const observer = new ResizeObserver(resize);
        const onFocusIn = (event: FocusEvent) => {
            focused = !(
                event.target instanceof Element &&
                event.target.closest("[data-motion-toggle]")
            );
            syncPlayback();
        };
        const onFocusOut = (event: FocusEvent) => {
            focused =
                event.relatedTarget instanceof Element &&
                host.contains(event.relatedTarget) &&
                !event.relatedTarget.closest("[data-motion-toggle]");
            syncPlayback();
        };
        const onPointerOver = (event: PointerEvent) => {
            hoveredCard =
                event.pointerType === "mouse" &&
                event.target instanceof Element &&
                Boolean(event.target.closest("[data-orbit-card]"));
            syncPlayback();
        };
        const onPointerLeave = () => {
            hoveredCard = false;
            syncPlayback();
        };

        intersection.observe(host);
        observer.observe(host);
        document.addEventListener("visibilitychange", syncPlayback);
        reducedMotion.addEventListener("change", resize);
        host.addEventListener("focusin", onFocusIn);
        host.addEventListener("focusout", onFocusOut);
        host.addEventListener("pointerover", onPointerOver);
        host.addEventListener("pointerleave", onPointerLeave);

        return () => {
            clearAnimations();
            intersection.disconnect();
            observer.disconnect();
            document.removeEventListener("visibilitychange", syncPlayback);
            reducedMotion.removeEventListener("change", resize);
            host.removeEventListener("focusin", onFocusIn);
            host.removeEventListener("focusout", onFocusOut);
            host.removeEventListener("pointerover", onPointerOver);
            host.removeEventListener("pointerleave", onPointerLeave);
        };
    }, []);

    return (
        <div ref={hostRef} className="home-ai-scene" data-running="false">
            {children}
        </div>
    );
}
