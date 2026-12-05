'use client';

import { useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { getPolicyObjectId } from "@/lib/policyId";
import { useBookmarks } from "@/lib/useBookmarks";
import { PolicyCard, type PolicyCardData } from "./policyCard";

type Legislation = PolicyCardData & {
    _id?: string;
    policy_id?: string;
};

const latestLegislationUrl = "/api/latest-legistlation";

// Phone-only prev/next buttons (the big side arrows are hidden below `sm`).
// `p-0!` beats the unlayered global `button { padding }` rule.
const mobileArrowClass = "inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-lightest-green p-0! text-darker-green sm:hidden";

export function LatestLegislation() {
    const [legislation, setLegislation] = useState<Legislation[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState("");
    const [carouselRef, carouselApi] = useEmblaCarousel({ loop: true, breakpoints: { "(prefers-reduced-motion: reduce)": { duration: 0 } } });
    const [selectedSlide, setSelectedSlide] = useState(0);
    const { bookmarkedIds, bookmarkError, toggleBookmark } = useBookmarks();

    useEffect(() => {
        let isMounted = true;
        let requestController: AbortController | undefined;

        async function loadLegislation() {
            requestController?.abort();
            const controller = new AbortController();
            requestController = controller;

            setIsLoading(true);
            setErrorMessage("");

            try {
                const response = await fetch(latestLegislationUrl, {
                    cache: "no-store",
                    signal: controller.signal,
                });

                if (!response.ok) {
                    throw new Error(`Request failed with status ${response.status}`);
                }

                const result: unknown = await response.json();
                if (!Array.isArray(result)) {
                    throw new Error("The legislation response was not a list.");
                }

                if (isMounted) {
                    setLegislation(result as Legislation[]);
                }
            } catch (error) {
                if (error instanceof Error && error.name === "AbortError") {
                    return;
                }

                console.error("Could not load latest legislation:", error);
                if (isMounted) {
                    setErrorMessage("Latest legislation could not be loaded.");
                }
            } finally {
                if (isMounted && requestController === controller) {
                    setIsLoading(false);
                }
            }
        }

        function reloadLegislation() {
            void loadLegislation();
        }

        void loadLegislation();
        window.addEventListener("legislation-clicked", reloadLegislation);

        return () => {
            isMounted = false;
            requestController?.abort();
            window.removeEventListener("legislation-clicked", reloadLegislation);
        };
    }, []);

    useEffect(() => {
        if (!carouselApi) {
            return;
        }

        const api = carouselApi;

        function updateSelectedSlide() {
            setSelectedSlide(api.selectedScrollSnap());
        }

        api.reInit();
        updateSelectedSlide();
        api.on("select", updateSelectedSlide);
        api.on("reInit", updateSelectedSlide);

        return () => {
            api.off("select", updateSelectedSlide);
            api.off("reInit", updateSelectedSlide);
        };
    }, [carouselApi, legislation.length]);

    return (
        <section
            aria-labelledby="latest-legislation-title"
            className="box-border w-full min-w-0 max-w-full px-4 py-16 text-center md:px-12"
        >
            <div className="flex w-full flex-col gap-6">
                <h2
                    className="font-bold text-title"
                    id="latest-legislation-title"
                >
                    Latest Legislation
                </h2>

                {isLoading && (
                    <p aria-live="polite" role="status">
                        Loading latest legislation...
                    </p>
                )}
                {!isLoading && errorMessage && (
                    <p role="alert">{errorMessage}</p>
                )}
                {!isLoading && !errorMessage && legislation.length === 0 && (
                    <p>
                        No legislation is available yet.
                    </p>
                )}

                {!isLoading && !errorMessage && legislation.length > 0 && (
                    <div className="flex w-full min-w-0 flex-col gap-4">
                        {bookmarkError && (
                            <p className="text-sm text-red-700" role="alert">
                                {bookmarkError}
                            </p>
                        )}
                        <div className="flex w-full min-w-0 items-center gap-2 sm:gap-4">
                            <button
                                aria-label="Previous legislation"
                                className="hidden shrink-0 bg-transparent p-1 text-darker-green hover:text-darkest-green sm:block"
                                onClick={() => carouselApi?.scrollPrev()}
                                type="button"
                            >
                                <svg
                                    aria-hidden="true"
                                    className="h-8 w-8 sm:h-10 sm:w-10"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                    strokeWidth="3"
                                >
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                                </svg>
                            </button>

                            <div
                                aria-label="Latest legislation"
                                aria-roledescription="carousel"
                                className="min-w-0 flex-1 overflow-hidden"
                                ref={carouselRef}
                                role="region"
                            >
                                <div className="flex touch-pan-y">
                                    {legislation.map((policy, index) => {
                                        const policyId = getPolicyObjectId(policy);

                                        return (
                                            <div
                                                className="min-w-0 shrink-0 grow-0 basis-full px-1"
                                                inert={index !== selectedSlide}
                                                key={policy.policy_id ?? policy._id ?? policy.title}
                                            >
                                                <PolicyCard
                                                    centerText
                                                    headingLevel="h3"
                                                    isBookmarked={policyId ? bookmarkedIds.includes(policyId) : undefined}
                                                    onBookmark={policyId ? () => void toggleBookmark(policyId) : undefined}
                                                    policy={policy}
                                                />
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            <button
                                aria-label="Next legislation"
                                className="hidden shrink-0 bg-transparent p-1 text-darker-green hover:text-darkest-green sm:block"
                                onClick={() => carouselApi?.scrollNext()}
                                type="button"
                            >
                                <svg
                                    aria-hidden="true"
                                    className="h-8 w-8 sm:h-10 sm:w-10"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                    strokeWidth="3"
                                >
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                                </svg>
                            </button>
                        </div>

                        <p className="sr-only" role="status">
                            Legislation {selectedSlide + 1} of {legislation.length}
                        </p>

                        {carouselApi && carouselApi.scrollSnapList().length > 1 && (
                            <div className="flex items-center justify-center gap-3">
                                <button
                                    aria-label="Previous legislation"
                                    className={mobileArrowClass}
                                    onClick={() => carouselApi.scrollPrev()}
                                    type="button"
                                >
                                    <svg aria-hidden="true" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                                    </svg>
                                </button>

                                <div aria-label="Choose a legislation card" className="flex flex-wrap justify-center gap-2" role="group">
                                    {carouselApi.scrollSnapList().map((_, index) => (
                                        <button
                                            aria-label={`Go to legislation ${index + 1}`}
                                            aria-pressed={selectedSlide === index}
                                            className={`size-6 rounded-full border border-darker-green transition-colors ${
                                                selectedSlide === index
                                                    ? "bg-darker-green"
                                                    : "bg-lightest-green hover:bg-darker-green"
                                            }`}
                                            key={index}
                                            onClick={() => carouselApi.scrollTo(index)}
                                            type="button"
                                        />
                                    ))}
                                </div>

                                <button
                                    aria-label="Next legislation"
                                    className={mobileArrowClass}
                                    onClick={() => carouselApi.scrollNext()}
                                    type="button"
                                >
                                    <svg aria-hidden="true" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                                    </svg>
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </section>
    );
}
