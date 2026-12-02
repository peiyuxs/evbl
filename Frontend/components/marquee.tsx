"use client";

import { useId, useState, type ReactNode } from "react";

export function Marquee({ children, label }: { children: ReactNode; label: string }) {
    const trackId = useId();
    const [paused, setPaused] = useState(false);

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
            <div className={paused ? undefined : "marquee mx-auto"} id={trackId}>
                <div className="marquee-track">
                    <div className="marquee-copy">{children}</div>
                    {!paused && (
                        <div aria-hidden="true" className="marquee-copy marquee-duplicate" inert>
                            {children}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
