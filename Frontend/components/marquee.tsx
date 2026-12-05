"use client";

import FastMarquee from "react-fast-marquee";
import { useId, useState, useSyncExternalStore, type ReactNode } from "react";

const subscribeToReducedMotion = (onChange: () => void) => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    mediaQuery.addEventListener("change", onChange);

    return () => mediaQuery.removeEventListener("change", onChange);
};

const getReducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Marquee({
    children,
    label,
    title,
}: {
    children: (isMoving: boolean, isAccessible: boolean) => ReactNode;
    label: string;
    title: string;
}) {
    const trackId = useId();
    const [paused, setPaused] = useState(false);
    const [hoverPaused, setHoverPaused] = useState(false);
    const [marqueeReady, setMarqueeReady] = useState(false);
    const prefersReducedMotion = useSyncExternalStore(
        subscribeToReducedMotion,
        getReducedMotion,
        () => true,
    );
    const isMoving = !paused && !prefersReducedMotion;
    const isPlaying = isMoving && !hoverPaused;

    return (
        <div className="w-full min-w-0">
            <div className="mb-4 flex w-full flex-wrap items-center justify-center gap-4 text-center">
                <h2 className="w-full text-center font-bold text-title">{title}</h2>
                <button
                    aria-controls={trackId}
                    className="button-light hidden min-h-10 shrink-0 text-center motion-safe:block"
                    onClick={() => setPaused((value) => !value)}
                    type="button"
                >
                    {paused ? "Start" : "Pause"} {label} scrolling
                </button>
            </div>
            <div id={trackId}>
                <div aria-hidden="true">
                    <div className={isMoving ? undefined : "hidden"}>
                        <div
                            className="w-full"
                            onMouseEnter={() => {
                                if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
                                    setHoverPaused(true);
                                }
                            }}
                            onMouseLeave={() => setHoverPaused(false)}
                        >
                            <FastMarquee
                                className="py-3"
                                onMount={() => setMarqueeReady(true)}
                                play={isPlaying}
                                speed={40}
                            >
                                {children(true, false)}
                            </FastMarquee>
                        </div>
                    </div>
                </div>
                <div className={isMoving && marqueeReady ? "sr-only focus-within:not-sr-only" : undefined} onFocus={() => setPaused(true)}>
                    {children(false, true)}
                </div>
            </div>
        </div>
    );
}
