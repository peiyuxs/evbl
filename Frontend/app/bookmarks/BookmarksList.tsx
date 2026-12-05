'use client';

import { useMemo, useState } from "react";
import { PolicyCard, type PolicyCardData } from "@/components/policyCard";

type BookmarksListProps = {
    policies: PolicyCardData[];
    removeBookmark: (policyId: string) => Promise<void>;
};

type SortOrder = "newest" | "oldest" | "title";

const legislativeStages: Record<string, string> = {
    "1": "Introduced",
    "2": "Engrossed",
    "3": "Enrolled",
    "4": "Passed",
    "5": "Vetoed",
};

function getStatusValue(policy: PolicyCardData) {
    return policy.status === undefined || policy.status === ""
        ? ""
        : String(policy.status);
}

function getStatusLabel(status: string) {
    return legislativeStages[status] ?? status;
}

function getJurisdictionValue(policy: PolicyCardData) {
    return policy.jurisdiction?.state || policy.jurisdiction?.level || "";
}

export function BookmarksList({ policies, removeBookmark }: BookmarksListProps) {
    const [filtersOpen, setFiltersOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [jurisdictionFilter, setJurisdictionFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("all");
    const [sortOrder, setSortOrder] = useState<SortOrder>("newest");

    const jurisdictions = useMemo(
        () =>
            Array.from(
                new Set(policies.map(getJurisdictionValue).filter(Boolean)),
            ).sort((first, second) => first.localeCompare(second)),
        [policies],
    );
    const statuses = useMemo(
        () =>
            Array.from(
                new Set(policies.map(getStatusValue).filter(Boolean)),
            ).sort((first, second) => first.localeCompare(second)),
        [policies],
    );
    const filteredPolicies = useMemo(() => {
        const query = searchQuery.trim().toLocaleLowerCase();
        const matches = policies.filter((policy) => {
            const matchesSearch =
                !query ||
                [
                    policy.title,
                    policy.description,
                    policy.doc_type,
                    getStatusValue(policy),
                    getStatusLabel(getStatusValue(policy)),
                    policy.last_action_date,
                    policy.effective_date,
                    policy.enacted_date,
                    policy.jurisdiction?.level,
                    policy.jurisdiction?.state,
                    policy.jurisdiction?.county,
                    policy.jurisdiction?.municipality,
                ].some((value) =>
                    value?.toLocaleLowerCase().includes(query),
                );
            const matchesJurisdiction =
                jurisdictionFilter === "all" ||
                getJurisdictionValue(policy) === jurisdictionFilter;
            const matchesStatus =
                statusFilter === "all" ||
                getStatusValue(policy) === statusFilter;

            return matchesSearch && matchesJurisdiction && matchesStatus;
        });

        return matches.sort((first, second) => {
            if (sortOrder === "title") {
                return first.title.localeCompare(second.title);
            }

            const dateOrder = (first.last_action_date ?? "").localeCompare(
                second.last_action_date ?? "",
            );
            return sortOrder === "newest" ? -dateOrder : dateOrder;
        });
    }, [jurisdictionFilter, policies, searchQuery, sortOrder, statusFilter]);

    return (
        <div className="flex w-full flex-col gap-6 md:flex-row">
            <aside className="w-full shrink-0 md:w-1/4 md:max-w-xs md:pt-2">
                <button
                    aria-controls="bookmark-filters"
                    aria-expanded={filtersOpen}
                    className="flex min-h-11 w-full items-center justify-between rounded-xl! border border-lightest-green bg-lightest-green px-4! font-semibold text-title md:hidden"
                    onClick={() => setFiltersOpen((open) => !open)}
                    type="button"
                >
                    <span>Filters</span>
                    <svg
                        aria-hidden="true"
                        className={`h-5 w-5 transition-transform motion-reduce:transition-none ${filtersOpen ? "rotate-180" : ""}`}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        viewBox="0 0 24 24"
                    >
                        <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                </button>
                <div
                    className={`${filtersOpen ? "mt-2 block" : "hidden"} rounded-xl border border-lightest-green bg-lightest-green p-4 md:mt-0 md:block`}
                    id="bookmark-filters"
                >
                    <h2 className="mb-4 hidden text-lg font-semibold text-title md:block">Filters</h2>

                    <label className="mb-4 block text-sm" htmlFor="bookmark-jurisdiction">
                        <span className="mb-1 block font-medium">Jurisdiction</span>
                        <select
                            className="min-h-11 w-full rounded border border-lightest-green bg-white px-2 py-2 md:min-h-0"
                            id="bookmark-jurisdiction"
                            onChange={(event) =>
                                setJurisdictionFilter(event.target.value)
                            }
                            value={jurisdictionFilter}
                        >
                            <option value="all">All jurisdictions</option>
                            {jurisdictions.map((jurisdiction) => (
                                <option key={jurisdiction} value={jurisdiction}>
                                    {jurisdiction}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="mb-4 block text-sm" htmlFor="bookmark-status">
                        <span className="mb-1 block font-medium">Legislative stage</span>
                        <select
                            className="min-h-11 w-full rounded border border-lightest-green bg-white px-2 py-2 md:min-h-0"
                            id="bookmark-status"
                            onChange={(event) => setStatusFilter(event.target.value)}
                            value={statusFilter}
                        >
                            <option value="all">All stages</option>
                            {statuses.map((status) => (
                                <option key={status} value={status}>
                                    {getStatusLabel(status)}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="block text-sm" htmlFor="bookmark-sort">
                        <span className="mb-1 block font-medium">Sort by</span>
                        <select
                            className="min-h-11 w-full rounded border border-lightest-green bg-white px-2 py-2 md:min-h-0"
                            id="bookmark-sort"
                            onChange={(event) => {
                                const value = event.target.value;
                                setSortOrder(
                                    value === "oldest" || value === "title"
                                        ? value
                                        : "newest",
                                );
                            }}
                            value={sortOrder}
                        >
                            <option value="newest">Most recent</option>
                            <option value="oldest">Oldest</option>
                            <option value="title">Title (A to Z)</option>
                        </select>
                    </label>
                </div>
            </aside>

            <section aria-label="Bookmarked policies" className="flex min-w-0 flex-1 flex-col pt-2">
                <div className="relative mb-4" role="search">
                    <label className="mb-1 block text-sm font-semibold text-title" htmlFor="bookmark-search">Search bookmarks</label>
                    <input
                        autoComplete="off"
                        className="min-h-11 w-full rounded-lg border border-gray-500 bg-white px-3 py-2 placeholder:text-gray-600 md:min-h-0"
                        id="bookmark-search"
                        onChange={(event) => setSearchQuery(event.target.value)}
                        placeholder="Enter a policy title or keyword"
                        spellCheck={false}
                        type="search"
                        value={searchQuery}
                    />
                </div>

                <div className="mb-4 flex min-h-8 flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <p role="status">
                        Showing {filteredPolicies.length} of {policies.length} bookmarked{" "}
                        {policies.length === 1 ? "policy" : "policies"}
                    </p>
                </div>

                <div className="flex-1">
                    {filteredPolicies.length > 0 ? (
                        <ul className="flex flex-col gap-4">
                            {filteredPolicies.map((policy) => (
                                <li key={policy.policy_id ?? policy.title}>
                                    <PolicyCard
                                        isBookmarked
                                        onBookmark={
                                            policy.policy_id
                                                ? removeBookmark.bind(
                                                      null,
                                                      policy.policy_id,
                                                  )
                                                : undefined
                                        }
                                        policy={policy}
                                    />
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p>No bookmarked policies match these search criteria.</p>
                    )}
                </div>
            </section>
        </div>
    );
}