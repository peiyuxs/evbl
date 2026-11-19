'use client';

import { useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";

// --- PLACEHOLDER (delete me) ---
type Legislation = {
    id: string | number;
    title: string;
};

function LegislationCard({ legislation }: { legislation: Legislation }) {
    return (
        <article className="w-fit p-4">
            <h3 className="text-2xl">{legislation.title}</h3>
        </article>
    );
}
// -------------------------------

export function LatestLegislation() {
    const [legislation, setLegislation] = useState<Legislation[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true });

    useEffect(() => {
        let active = true;
        let currentRequest: AbortController | undefined;

        async function loadLatestLegislation() {
            currentRequest?.abort();
            const controller = new AbortController();
            currentRequest = controller;

            // --- PLACEHOLDER MOCK (delete me) ---
            setLegislation([
                { id: 1, title: "Clean Air Amendment Act" },
                { id: 2, title: "Urban Green Spaces Bill" },
                { id: 3, title: "Renewable Energy Incentives Act" },
                { id: 4, title: "Water Conservation Standards Act" },
            ]);
            setError("");
            setLoading(false);
            return;
            // ------------------------------------

            try {
                const response = await fetch("/api/legislation/latest", {
                    cache: "no-store",
                    signal: controller.signal,
                });
                if (!response.ok) {
                    throw new Error(
                        `Latest legislation request failed: ${response.status}`
                    );
                }

                const result: Legislation[] = await response.json();
                if (active) {
                    setLegislation(result);
                    setError("");
                }
            } catch (cause) {
                if (cause instanceof Error && cause.name === "AbortError") {
                    return;
                }
                console.error("Could not load latest legislation:", cause);
                if (active) {
                    setError("Latest legislation could not be loaded.");
                }
            } finally {
                if (active && currentRequest === controller) {
                    setLoading(false);
                }
            }
        }

        const onLegislationClicked = () => {
            void loadLatestLegislation();
        };

        void loadLatestLegislation();
        window.addEventListener("legislation-clicked", onLegislationClicked);

        return () => {
            active = false;
            currentRequest?.abort();
            window.removeEventListener("legislation-clicked", onLegislationClicked);
        };
    }, []);

    return (
        <section className="flex min-h-full flex-col gap-2 py-20 px-10"
                 aria-labelledby="latest-legislation-title" >
            <h1 className="font-bold text-title" id="latest-legislation-title">
                Latest Legislation
            </h1>

            {loading && <p role="status">Loading latest legislation...</p>}
            {!loading && error && <p role="alert">{error}</p>}
            {!loading && !error && legislation.length === 0 && (
                <p>No legislation is available yet.</p>
            )}

            {!loading && !error && legislation.length > 0 && (
                <div className="flex flex-1 items-center gap-4">
                    
                    {/* Left Arrow */}
                    <button
                        type="button"
                        onClick={() => emblaApi?.scrollPrev()}
                        aria-label="Previous legislation"
                        className="shrink-0 cursor-pointer p-0 bg-transparent rounded-none text-darker-green hover:text-darkest-green transition-colors"
                    >
                        <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                        </svg>
                    </button>

                    {/* Carousel Viewport */}
                    <div
                        ref={emblaRef}
                        className="min-w-0 flex-1 overflow-hidden"
                        role="region"
                        aria-roledescription="carousel"
                        aria-label="Latest legislation"
                    >
                        <div className="flex touch-pan-y">
                            {legislation.map((item) => (
                                <div key={item.id} className="shrink-0">
                                    <LegislationCard legislation={item} />
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Right Arrow */}
                    <button
                        type="button"
                        onClick={() => emblaApi?.scrollNext()}
                        aria-label="Next legislation"
                        className="shrink-0 cursor-pointer p-0 bg-transparent rounded-none text-darker-green hover:text-darkest-green transition-colors"
                    >
                        <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                        </svg>
                    </button>
                </div>
            )}
        </section>
    );
}