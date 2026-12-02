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
}: {
    children: (isMoving: boolean) => ReactNode;
    label: string;
}) {
    const trackId = useId();
    const [paused, setPaused] = useState(false);
    const [marqueeReady, setMarqueeReady] = useState(false);
    const prefersReducedMotion = useSyncExternalStore(
        subscribeToReducedMotion,
        getReducedMotion,
        () => true,
    );
    const isMoving = !paused && !prefersReducedMotion;

    return (
        <div className="w-full min-w-0">
            <button
                aria-controls={trackId}
                className="button-light mx-auto mb-4 hidden min-h-10 motion-safe:block"
                onClick={() => setPaused((value) => !value)}
                type="button"
            >
                {paused ? "Resume" : "Pause"} {label} scrolling
            </button>
            <div id={trackId}>
                <div aria-hidden="true">
                    <div className={isMoving ? undefined : "hidden"}>
                        <FastMarquee
                            className="mx-auto max-w-4xl py-3"
                            onMount={() => setMarqueeReady(true)}
                            play={isMoving}
                            speed={40}
                        >
                            {children(true)}
                        </FastMarquee>
                    </div>
                    {(!isMoving || !marqueeReady) && children(false)}
                </div>
                <div className="sr-only">{children(false)}</div>
            </div>
        </div>
    );
}
