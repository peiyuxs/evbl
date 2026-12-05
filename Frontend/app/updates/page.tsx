'use client';

import { useEffect, useRef, useState } from "react";
import { useAdminUpdates, type AdminUpdate } from "@/lib/adminUpdates";
import { useBookmarks } from "@/lib/useBookmarks";

/* Sample demo updates commented out — uncomment below (and merge into allUpdates) to re-enable.
const updates = [
    {
        id: "DEMO-001",
        date: "2026-11-05",
        title: "Battery collection proposal referred",
        event: "Committee referral",
        description: "The proposal was referred to the environment committee for review.",
        status: "Introduced → In committee",
        sourceType: "Committee action notice",
    },
    {
        id: "DEMO-002",
        date: "2026-11-04",
        title: "Second-life battery text amended",
        event: "Amendment posted",
        description: "A revised draft adds language about testing batteries before reuse.",
        status: "In committee · amended text",
        sourceType: "Amended bill text",
    },
    {
        id: "DEMO-003",
        date: "2026-11-03",
        title: "Battery storage hearing announced",
        event: "Hearing scheduled",
        description: "A public hearing notice was posted for the battery storage proposal.",
        status: "In committee → Hearing scheduled",
        sourceType: "Public hearing notice",
    },
    {
        id: "DEMO-004",
        date: "2026-11-02",
        title: "Recycling proposal passes one chamber",
        event: "Chamber passage",
        description: "The proposal passed one legislative chamber and moves to the other.",
        status: "Floor vote → Passed one chamber",
        sourceType: "Chamber vote record",
    },
    {
        id: "DEMO-005",
        date: "2026-11-01",
        title: "Battery recovery measure signed",
        event: "Signed into law",
        description: "The example battery recovery measure was signed after legislative approval.",
        status: "Passed both chambers → Signed",
        sourceType: "Enactment notice",
    },
    {
        id: "DEMO-006",
        date: "2026-10-31",
        title: "Battery handling guidance revised",
        event: "Agency guidance",
        description: "An agency published revised guidance on handling retired EV batteries.",
        status: "Guidance updated · not a new law",
        sourceType: "Agency guidance bulletin",
    },
];

const jurisdiction = "NJ";
const sampleNotice = "Illustrative date and event · No official record linked";
*/

const resultsPerPage = 6;
const sortOptions = ["New", "Oldest", "Most Read"] as const;
const monthAndYear = new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
});

type Update = AdminUpdate;
type SortOption = (typeof sortOptions)[number];

export default function UpdatesPage() {
    const [searchQuery, setSearchQuery] = useState("");
    const [sort, setSort] = useState<SortOption>("New");
    const [activePage, setActivePage] = useState(1);
    const { bookmarkedIds, bookmarkError, toggleBookmark } = useBookmarks();
    const [readCounts, setReadCounts] = useState<Record<string, number>>({});
    const [selectedUpdate, setSelectedUpdate] = useState<Update | null>(null);
    const detailsDialog = useRef<HTMLDialogElement>(null);
    const adminUpdatesSnapshot = useAdminUpdates();

    const allUpdates: Update[] = adminUpdatesSnapshot.updates; // Previously merged with demo updates: [...adminUpdatesSnapshot.updates, ...updates]
    const searchTerms = searchQuery.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const matchingUpdates = allUpdates.filter((update) => {
        const searchableText = [
            update.id, update.title, update.event,
            update.description, update.status, update.sourceType,
        ].join(" ").toLowerCase();

        return searchTerms.every((term) => searchableText.includes(term));
    });

    matchingUpdates.sort((first, second) => {
        const newestFirst = second.date.localeCompare(first.date);
        if (sort === "Oldest") return -newestFirst;
        if (sort === "Most Read") {
            return (readCounts[second.id] ?? 0) - (readCounts[first.id] ?? 0) || newestFirst;
        }
        return newestFirst;
    });

    const pageCount = Math.ceil(matchingUpdates.length / resultsPerPage);
    const firstResult = (activePage - 1) * resultsPerPage;
    const visibleUpdates = matchingUpdates.slice(firstResult, firstResult + resultsPerPage);

    function changeSearchQuery(value: string) {
        setSearchQuery(value);
        setActivePage(1);
    }

    useEffect(() => {
        if (selectedUpdate) detailsDialog.current?.showModal();
    }, [selectedUpdate]);

    function readUpdate(update: Update) {
        setSelectedUpdate(update);
        setReadCounts((counts) => ({ ...counts, [update.id]: (counts[update.id] ?? 0) + 1 }));
    }

    return (
        <section aria-labelledby="updates-heading" className="mx-auto max-w-7xl p-4 text-title md:p-6">
            <h1 id="updates-heading" className="sr-only">Policy updates</h1>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
                <div className="w-full max-w-lg md:w-5/12">
                    <label className="mb-1 block text-sm font-semibold" htmlFor="update-search">Search updates</label>
                    <div className="relative">
                        <input
                            className="min-h-11 w-full rounded-full border border-gray-500 bg-white py-2 pl-4 pr-11 text-base placeholder:text-gray-600 md:min-h-0 md:pl-3 md:text-sm"
                            id="update-search"
                            onChange={(event) => changeSearchQuery(event.target.value)}
                            placeholder="Search"
                            type="search"
                            value={searchQuery}
                        />
                        <button
                            aria-label="Clear search"
                            className="absolute inset-y-0 right-1 min-w-10 text-lg"
                            onClick={() => changeSearchQuery("")}
                            type="button"
                        >
                            ×
                        </button>
                    </div>
                </div>

                <div aria-label="Sort updates" className="flex flex-wrap gap-2 text-sm" role="group">
                    {sortOptions.map((option) => (
                        <button
                            aria-pressed={sort === option}
                            className={`${sort === option ? "button-dark" : "button-light"} max-md:min-h-11`}
                            key={option}
                            onClick={() => {
                                setSort(option);
                                setActivePage(1);
                            }}
                            type="button"
                        >
                            {sort === option && <span aria-hidden="true">✓ </span>}
                            {option}
                        </button>
                    ))}
                </div>
            </div>

            <p className="mb-3 text-sm" role="status">
                {matchingUpdates.length
                    ? `${matchingUpdates.length} ${matchingUpdates.length === 1 ? "update" : "updates"}. Page ${activePage} of ${pageCount}.`
                    : allUpdates.length === 0
                        ? "No updates are available yet."
                        : "No matching updates found."}
            </p>
            {adminUpdatesSnapshot.error && (
                <p className="mb-3 text-sm text-red-700" role="alert">
                    Locally saved admin updates could not be loaded from this browser.
                </p>
            )}
            {bookmarkError && (
                <p className="mb-3 text-sm text-red-700" role="alert">
                    {bookmarkError}
                </p>
            )}

            <ul className="space-y-2">
                {visibleUpdates.map((update) => {
                    const isBookmarked = bookmarkedIds.includes(update.id);

                    return (
                        <li key={update.id}>
                            <article className="flex flex-col gap-4 rounded-lg border border-lightest-green bg-white p-4 sm:flex-row">
                                <div className="shrink-0 rounded bg-lightest-green px-4 py-3 sm:w-1/4 sm:px-5 sm:py-4 md:px-7">
                                    <p className="text-xs font-bold text-darker-green">
                                        {update.sourceType === "Admin-created update" ? "ADMIN UPDATE" : update.sourceType.toUpperCase()}
                                    </p>
                                    <time className="mt-2 block font-bold uppercase" dateTime={update.date}>
                                        <span className="block text-4xl sm:text-5xl">{update.date.slice(-2)}</span>
                                        {monthAndYear.format(new Date(update.date))}
                                    </time>
                                    <p className="mt-2 text-sm text-darker-green sm:mt-5">{update.event}</p>
                                </div>

                                <div className="min-w-0 flex-1">
                                    <div className="flex items-start justify-between gap-2">
                                        <h2 className="text-lg leading-tight font-bold">{update.title}</h2>
                                        <button
                                            aria-label={`Bookmark ${update.title}`}
                                            aria-pressed={isBookmarked}
                                            className="shrink-0 hover:text-darker-green max-md:min-h-11"
                                            onClick={() => void toggleBookmark(update.id)}
                                            type="button"
                                        >
                                            <svg
                                                aria-hidden="true"
                                                className="size-6"
                                                fill={isBookmarked ? "currentColor" : "none"}
                                                viewBox="0 0 24 24"
                                                stroke="currentColor"
                                                strokeWidth="2"
                                            >
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M7 3.75h10a1.5 1.5 0 0 1 1.5 1.5v14l-6.5-3.75L5.5 19.25v-14A1.5 1.5 0 0 1 7 3.75Z" />
                                            </svg>
                                        </button>
                                    </div>
                                    <p className="text-xs font-bold text-darker-green">
                                        {update.id} · {update.event}
                                    </p>
                                    <p className="mt-2 max-w-md text-sm text-gray-600">{update.description}</p>
                                    <button aria-label={`Read ${update.title}`} className="button-dark mt-3 text-sm max-md:min-h-11" onClick={() => readUpdate(update)} type="button">
                                        Read <span aria-hidden="true">→</span>
                                    </button>
                                    <p className="mt-2 text-sm font-bold">{update.status}</p>
                                    <p className="mt-2 text-xs text-gray-600">Source type: {update.sourceType}</p>
                                </div>
                            </article>
                        </li>
                    );
                })}
            </ul>

            <p className="mt-7 text-center text-xs text-gray-600">
                Browser-saved admin updates.
            </p>

            {pageCount > 0 && (
                <div aria-label="Updates pagination" className="mt-6 flex items-center justify-center gap-2 text-sm" role="group">
                    <button
                        className="hover:bg-lightest-green disabled:text-gray-500 max-md:min-h-11"
                        disabled={activePage === 1}
                        onClick={() => setActivePage((page) => page - 1)}
                        type="button"
                    >
                        <span aria-hidden="true">← </span>Previous
                    </button>
                    <span aria-current="page" className="rounded-lg bg-button-dark px-3 py-1 text-white">
                        {activePage}
                    </span>
                    <button
                        className="hover:bg-lightest-green disabled:text-gray-500 max-md:min-h-11"
                        disabled={activePage === pageCount}
                        onClick={() => setActivePage((page) => page + 1)}
                        type="button"
                    >
                        Next <span aria-hidden="true">→</span>
                    </button>
                </div>
            )}

            <dialog aria-labelledby="update-details-heading" className="m-auto max-h-[85dvh] w-11/12 max-w-lg overflow-y-auto rounded-lg border border-lightest-green bg-white p-5 text-title backdrop:bg-black/60 sm:p-6" onClose={() => setSelectedUpdate(null)} ref={detailsDialog}>
                <h2 className="text-xl font-bold" id="update-details-heading">{selectedUpdate?.title}</h2>
                {selectedUpdate && (
                    <div className="mt-3 space-y-2 text-sm">
                        <p className="font-semibold text-darker-green">
                            {selectedUpdate.id} · {selectedUpdate.event}
                        </p>
                        <p>{selectedUpdate.description}</p>
                        <p className="font-semibold">{selectedUpdate.status}</p>
                        <p>Source type: {selectedUpdate.sourceType}</p>
                    </div>
                )}
                <form className="mt-4" method="dialog">
                    <button className="button-dark max-md:min-h-11" type="submit">Close</button>
                </form>
            </dialog>
        </section>
    );
}
