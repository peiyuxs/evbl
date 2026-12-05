'use client';

import { useEffect, useRef, useState } from "react";
import { PolicyCard, type PolicyCardData } from "@/components/policyCard";
import { getPolicyObjectId } from "@/lib/policyId";
import { getPolicySourceUrl } from "@/lib/policySource";
import { getPolicyDisplayTitle } from "@/lib/policyTitle";
import { useBookmarks } from "@/lib/useBookmarks";
import {
    getPolicyStatusLabel,
    getPolicyStatusSearchCriteria,
    getStateSearchAliases,
    stateCodes,
} from "@/lib/policyMetadata";

type PolicyResult = PolicyCardData & {
    _id?: string;
    policy_id?: string;
    enacted_date?: string;
    doc_type?: string;
    identifiers?: {
        official_num?: string;
        bill_num?: string;
        regulation_num?: string;
    };
};

type SearchFilters = {
    searchQuery: string;
    jurisdiction: string;
    topic: string;
    status: string;
};

const searchUrl = "/api/policies/search";
const resultsPerPage = 10;
const searchableFields = [
    "title",
    "description",
    "jurisdiction.state",
    "jurisdiction.county",
    "jurisdiction.municipality",
    "source.source_name",
    "doc_type",
    "identifiers.bill_num",
    "identifiers.official_num",
];

function escapeRegularExpression(value: string) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function textSearch(value: string) {
    return {
        $regex: escapeRegularExpression(value),
        $options: "i",
    };
}

function getPartialStateAliases(searchTerm: string) {
    const normalizedTerm = searchTerm.toLowerCase();

    return Object.entries(stateCodes)
        .filter(([stateName, stateCode]) =>
            stateName.split(" ").some((word) => word.startsWith(normalizedTerm))
            || stateCode.toLowerCase().startsWith(normalizedTerm),
        )
        .flatMap(([stateName, stateCode]) => [stateName, stateCode]);
}

function createSearchCriteria(filters: SearchFilters) {
    const conditions: Record<string, unknown>[] = [];
    const searchQuery = filters.searchQuery.trim();

    if (searchQuery) {
        const searchTerms = searchQuery.split(/\s+/).filter(Boolean);
        const termConditions = searchTerms.map((term) => {
            const searchOptions: Record<string, unknown>[] = searchableFields.map((field) => ({
                [field]: textSearch(term),
            }));

            if (/^as/i.test(term)) {
                searchOptions.push(
                    { "identifiers.bill_num": { $regex: "^(?:AB|A)\\s*", $options: "i" } },
                    { "identifiers.official_num": { $regex: "^(?:AB|A)\\s*", $options: "i" } },
                );
            }

            if (/^se/i.test(term)) {
                searchOptions.push(
                    { "identifiers.bill_num": { $regex: "^(?:SB|S)\\s*", $options: "i" } },
                    { "identifiers.official_num": { $regex: "^(?:SB|S)\\s*", $options: "i" } },
                );
            }

            const stateAliases = new Set([
                ...getStateSearchAliases(term),
                ...getStateSearchAliases(searchQuery),
                ...getPartialStateAliases(term),
            ]);

            for (const stateAlias of stateAliases) {
                searchOptions.push({ "jurisdiction.state": textSearch(stateAlias) });
            }

            return { $or: searchOptions };
        });

        const billNumberMatches = searchQuery.match(/\b(?:AB|SB|A|S)\s*\d+[A-Z]?\b/gi) ?? [];
        for (const billNumber of billNumberMatches) {
            const normalizedBillNumber = billNumber.replace(/\s+/g, "").toUpperCase();
            termConditions.push({
                $or: [
                    { "identifiers.bill_num": textSearch(normalizedBillNumber) },
                    { "identifiers.official_num": textSearch(normalizedBillNumber) },
                ],
            });
        }

        conditions.push({ $and: termConditions });
    }

    if (filters.jurisdiction !== "all") {
        conditions.push({ "jurisdiction.level": filters.jurisdiction });
    }

    if (filters.topic !== "all") {
        conditions.push({
            $or: [
                { title: textSearch(filters.topic) },
                { description: textSearch(filters.topic) },
            ],
        });
    }

    if (filters.status !== "all") {
        conditions.push(getPolicyStatusSearchCriteria(filters.status));
    }

    if (conditions.length === 0) {
        return {};
    }

    if (conditions.length === 1) {
        return conditions[0];
    }

    return { $and: conditions };
}

function getPolicyId(policy: PolicyResult) {
    return (
        getPolicyObjectId(policy) ??
        policy.policy_id ??
        policy._id ??
        `${policy.title}-${policy.source?.source_url ?? ""}`
    );
}

type PolicyDetailsProps = {
    policy: PolicyResult;
    onClose: () => void;
};

function PolicyDetails({ policy, onClose }: PolicyDetailsProps) {
    const dialog = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const element = dialog.current;
        element?.showModal();
        return () => element?.close();
    }, []);

    const jurisdiction = policy.jurisdiction;
    const jurisdictionName = jurisdiction
        ? [jurisdiction.municipality, jurisdiction.county, jurisdiction.state]
            .filter(Boolean)
            .join(", ") || jurisdiction.level
        : "";
    const status = getPolicyStatusLabel(policy.status);
    const sourceUrl = getPolicySourceUrl(policy);
    const displayTitle = getPolicyDisplayTitle(policy);

    return (
        <dialog
            aria-labelledby="policy-details-title"
            className="policy-dialog m-auto w-11/12 max-w-xl overflow-y-auto rounded-xl border border-lightest-green bg-white p-5 shadow-xl backdrop:bg-black/60 sm:p-6"
            onClick={(event) => {
                if (event.target === event.currentTarget) event.currentTarget.close();
            }}
            onClose={(event) => {
                if (!event.currentTarget.open) onClose();
            }}
            ref={dialog}
        >
            <div className="relative">
                <button
                    aria-label="Close policy details"
                    className="absolute right-0 top-0 min-h-11 min-w-11 text-2xl text-title md:min-h-8 md:min-w-8"
                    onClick={() => dialog.current?.close()}
                    type="button"
                >
                    ×
                </button>

                <h2 className="mb-3 pr-12 text-xl font-semibold text-title" id="policy-details-title">
                    {displayTitle}
                </h2>
                {policy.description?.trim() && (
                    <section aria-labelledby="policy-summary-heading" className="mb-4 space-y-2">
                        <h3 className="text-sm font-semibold text-title" id="policy-summary-heading">Policy summary</h3>
                        {policy.description.trim().split(/\n\s*\n/).map((paragraph, index) => (
                            <p className="text-sm text-gray-700" key={index}>{paragraph}</p>
                        ))}
                    </section>
                )}

                <div className="mb-5 flex flex-wrap gap-3 text-sm text-gray-600">
                    {status && <span>Legislative stage: {status}</span>}
                    {jurisdictionName && <span>Jurisdiction: {jurisdictionName}</span>}
                    {policy.effective_date && <span>Effective: {policy.effective_date}</span>}
                    {policy.enacted_date && <span>Enacted: {policy.enacted_date}</span>}
                </div>

                {sourceUrl && (
                    <a
                        className="inline-flex items-center gap-2 rounded-lg bg-button-light px-3 py-2 text-sm transition-colors hover:bg-button-dark hover:text-white max-md:min-h-11"
                        href={sourceUrl}
                        rel="noreferrer"
                        target="_blank"
                    >
                        Read original policy (opens in a new tab) <span aria-hidden="true">→</span>
                    </a>
                )}
            </div>
        </dialog>
    );
}

export default function SearchPage() {
    const [policies, setPolicies] = useState<PolicyResult[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [jurisdiction, setJurisdiction] = useState("all");
    const [topic, setTopic] = useState("all");
    const [status, setStatus] = useState("all");
    const { bookmarkedIds, bookmarkError, toggleBookmark } = useBookmarks();
    const [activePage, setActivePage] = useState(1);
    const [selectedPolicy, setSelectedPolicy] = useState<PolicyResult | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState("");
    const [isAutocompleteOpen, setIsAutocompleteOpen] = useState(false);
    // On phones the filters are collapsed behind a toggle; from `md` up they are always shown.
    const [filtersOpen, setFiltersOpen] = useState(false);
    const activeFilterCount = [jurisdiction, topic, status].filter((value) => value !== "all").length;
    const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1);

    const autocompleteSuggestions = !isLoading && searchQuery.trim()
        ? Array.from(new Set(policies.map(getPolicyDisplayTitle).filter(Boolean)))
            .filter((title) => title.toLowerCase() !== searchQuery.trim().toLowerCase())
            .slice(0, 5)
        : [];

    useEffect(() => {
        if (isAutocompleteOpen && activeSuggestionIndex >= 0 && activeSuggestionIndex < autocompleteSuggestions.length) {
            document.getElementById(`policy-suggestion-${activeSuggestionIndex}`)?.scrollIntoView({ block: "nearest" });
        }
    }, [isAutocompleteOpen, activeSuggestionIndex, autocompleteSuggestions.length]);

    useEffect(() => {
        const controller = new AbortController();
        let isActive = true;

        async function searchPolicies() {
            setIsLoading(true);
            setErrorMessage("");

            try {
                const response = await fetch(
                    `${searchUrl}?quantity=${resultsPerPage}&page=${activePage}`,
                    {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(
                            createSearchCriteria({ searchQuery, jurisdiction, topic, status }),
                        ),
                        cache: "no-store",
                        signal: controller.signal,
                    },
                );

                if (!response.ok) {
                    const responseBody: unknown = await response.json().catch(() => null);
                    const detail =
                        responseBody &&
                            typeof responseBody === "object" &&
                            "detail" in responseBody &&
                            typeof responseBody.detail === "string"
                            ? responseBody.detail
                            : `Policy search failed with status ${response.status}.`;
                    throw new Error(detail);
                }

                const result: unknown = await response.json();
                if (!Array.isArray(result)) {
                    throw new Error("The policy search response was not a list.");
                }

                if (isActive) {
                    setPolicies(result as PolicyResult[]);
                }
            } catch (error) {
                if (error instanceof Error && error.name === "AbortError") {
                    return;
                }

                console.error("Could not search policies:", error);
                if (isActive) {
                    setErrorMessage("Policy records are temporarily unavailable. Please try again later.");
                    setPolicies([]);
                }
            } finally {
                if (isActive) {
                    setIsLoading(false);
                }
            }
        }

        const searchDelay = window.setTimeout(() => {
            void searchPolicies();
        }, 250);

        return () => {
            isActive = false;
            window.clearTimeout(searchDelay);
            controller.abort();
        };
    }, [activePage, jurisdiction, searchQuery, status, topic]);

    const hasNextPage = policies.length === resultsPerPage;

    function clearFilters() {
        setSearchQuery("");
        setJurisdiction("all");
        setTopic("all");
        setStatus("all");
        setActivePage(1);
    }

    function changeSearchQuery(value: string) {
        setSearchQuery(value);
        setActivePage(1);
        setActiveSuggestionIndex(-1);
        setIsAutocompleteOpen(true);
    }

    function selectSuggestion(title: string) {
        setSearchQuery(title);
        setActivePage(1);
        setIsAutocompleteOpen(false);
        setActiveSuggestionIndex(-1);
    }

    function changeJurisdiction(value: string) {
        setJurisdiction(value);
        setActivePage(1);
    }

    function changeTopic(value: string) {
        setTopic(value);
        setActivePage(1);
    }

    function changeStatus(value: string) {
        setStatus(value);
        setActivePage(1);
    }

    return (
        <div className="w-full bg-white p-4 py-12 md:p-12">
            {selectedPolicy && (
                <PolicyDetails
                    onClose={() => setSelectedPolicy(null)}
                    policy={selectedPolicy}
                />
            )}
            <section className="flex flex-col gap-5">
                <h1 className="font-bold text-title">Policies</h1>
                <div className="flex w-full flex-col gap-6 md:flex-row">
                    <aside className="w-full shrink-0 md:w-1/4 md:max-w-xs md:pt-2">
                        <button
                            aria-controls="policy-filters"
                            aria-expanded={filtersOpen}
                            className="flex min-h-11 w-full items-center justify-between rounded-xl! border border-lightest-green bg-lightest-green px-4! font-semibold text-title md:hidden"
                            onClick={() => setFiltersOpen((open) => !open)}
                            type="button"
                        >
                            <span>
                                Filters
                                {activeFilterCount > 0 && <span className="ml-2 font-normal text-darker-green">({activeFilterCount} applied)</span>}
                            </span>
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
                            id="policy-filters"
                        >
                            <h2 className="mb-4 hidden text-lg font-semibold text-title md:block">Filters</h2>

                            <label className="mb-4 block text-sm" htmlFor="jurisdiction">
                                <span className="mb-1 block font-medium">Jurisdiction</span>
                                <select
                                    className="min-h-11 w-full rounded border border-lightest-green bg-white px-2 py-2 md:min-h-0"
                                    id="jurisdiction"
                                    onChange={(event) => changeJurisdiction(event.target.value)}
                                    value={jurisdiction}
                                >
                                    <option value="all">All levels</option>
                                    <option value="state">States</option>
                                    <option value="county">Counties</option>
                                    <option value="municipality">Cities and towns</option>
                                </select>
                            </label>

                            <label className="mb-4 block text-sm" htmlFor="policy-topic">
                                <span className="mb-1 block font-medium">Topic words</span>
                                <select
                                    className="min-h-11 w-full rounded border border-lightest-green bg-white px-2 py-2 md:min-h-0"
                                    id="policy-topic"
                                    onChange={(event) => changeTopic(event.target.value)}
                                    value={topic}
                                >
                                    <option value="all">All topics</option>
                                    <option value="recycling">Recycling</option>
                                    <option value="safety">Safety</option>
                                    <option value="battery">Battery use</option>
                                </select>
                            </label>

                            <label className="block text-sm" htmlFor="policy-status">
                                <span className="mb-1 block font-medium">Legislative stage</span>
                                <select
                                    className="min-h-11 w-full rounded border border-lightest-green bg-white px-2 py-2 md:min-h-0"
                                    id="policy-status"
                                    onChange={(event) => changeStatus(event.target.value)}
                                    value={status}
                                >
                                    <option value="all">All stages</option>
                                    <option value="1">Introduced</option>
                                    <option value="2">Engrossed</option>
                                    <option value="3">Enrolled</option>
                                    <option value="4">Passed</option>
                                    <option value="5">Vetoed</option>
                                    <option value="enacted">Enacted</option>
                                </select>
                            </label>
                        </div>
                    </aside>

                    <section aria-label="Policy search results" className="flex min-w-0 flex-1 flex-col pt-2">
                        <div className="relative mb-4" role="search">
                            <label className="mb-1 block text-sm font-semibold text-title" htmlFor="policy-search">Search policies</label>
                            <input
                                aria-activedescendant={isAutocompleteOpen && activeSuggestionIndex >= 0 && activeSuggestionIndex < autocompleteSuggestions.length ? `policy-suggestion-${activeSuggestionIndex}` : undefined}
                                aria-autocomplete="list"
                                role="combobox"
                                aria-controls={isAutocompleteOpen && autocompleteSuggestions.length > 0 ? "policy-search-suggestions" : undefined}
                                aria-expanded={isAutocompleteOpen && autocompleteSuggestions.length > 0}
                                className="min-h-11 w-full rounded-lg border border-gray-500 bg-white px-3 py-2 placeholder:text-gray-600 md:min-h-0"
                                id="policy-search"
                                onBlur={() => setIsAutocompleteOpen(false)}
                                onChange={(event) => changeSearchQuery(event.target.value)}
                                onFocus={() => setIsAutocompleteOpen(true)}
                                onKeyDown={(event) => {
                                    if (!isAutocompleteOpen || autocompleteSuggestions.length === 0) {
                                        return;
                                    }

                                    if (event.key === "ArrowDown") {
                                        event.preventDefault();
                                        setActiveSuggestionIndex((current) => (current + 1) % autocompleteSuggestions.length);
                                    } else if (event.key === "ArrowUp") {
                                        event.preventDefault();
                                        setActiveSuggestionIndex((current) =>
                                            current <= 0 ? autocompleteSuggestions.length - 1 : current - 1,
                                        );
                                    } else if (event.key === "Enter" && activeSuggestionIndex >= 0 && activeSuggestionIndex < autocompleteSuggestions.length) {
                                        event.preventDefault();
                                        selectSuggestion(autocompleteSuggestions[activeSuggestionIndex]);
                                    } else if (event.key === "Escape") {
                                        setIsAutocompleteOpen(false);
                                    }
                                }}
                                autoComplete="off"
                                placeholder="Enter a policy title or keyword"
                                spellCheck={false}
                                type="search"
                                value={searchQuery}
                            />
                            {isAutocompleteOpen && autocompleteSuggestions.length > 0 && (
                                <ul
                                    className="absolute left-0 top-full z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-lightest-green bg-white py-1 shadow-lg md:w-2/3 xl:w-1/2"
                                    id="policy-search-suggestions"
                                    aria-label="Suggested policy titles"
                                    role="listbox"
                                >
                                    {autocompleteSuggestions.map((title, index) => (
                                        <li key={title} role="presentation">
                                            <button
                                                className={`w-full px-3 py-2 text-left text-sm text-gray-800 hover:bg-lightest-green max-md:min-h-11 ${activeSuggestionIndex === index ? "bg-lightest-green" : ""}`}
                                                id={`policy-suggestion-${index}`}
                                                onMouseDown={(event) => event.preventDefault()}
                                                onClick={() => selectSuggestion(title)}
                                                role="option"
                                                aria-selected={activeSuggestionIndex === index}
                                                tabIndex={-1}
                                                type="button"
                                            >
                                                {title}
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>

                        <div className="mb-4 flex min-h-8 flex-wrap items-center justify-between gap-x-3 gap-y-1">
                            <p role="status">
                                {isLoading ? "Searching policies..." : errorMessage ? "" :
                                    policies.length ? `${policies.length} policies on page ${activePage}` : "No matching policies found."}
                            </p>
                            {(searchQuery || jurisdiction !== "all" || topic !== "all" || status !== "all") && (
                                <button
                                    className="rounded px-3 py-1 text-sm text-darker-green hover:bg-lightest-green max-md:min-h-11"
                                    onClick={() => {
                                        clearFilters();
                                        document.getElementById("policy-search")?.focus();
                                    }}
                                    type="button"
                                >
                                    Clear search and filters
                                </button>
                            )}
                        </div>

                        <div className="flex-1">
                            {bookmarkError && (
                                <p className="mb-3 text-sm text-red-700" role="alert">
                                    {bookmarkError}
                                </p>
                            )}
                            {!isLoading && errorMessage && <p className="py-8 text-center" role="alert">{errorMessage}</p>}

                            {!isLoading && !errorMessage && policies.length > 0 && (
                                <ul className="flex flex-col gap-4">
                                    {policies.map((policy) => {
                                        const policyId = getPolicyId(policy);

                                        return (
                                            <li key={policyId}>
                                                <PolicyCard
                                                    isBookmarked={bookmarkedIds.includes(policyId)}
                                                    onBookmark={() => void toggleBookmark(policyId)}
                                                    onDetails={() => setSelectedPolicy(policy)}
                                                    policy={policy}
                                                />
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </div>

                        <div aria-label="Policy results pagination" className="mt-8 flex flex-wrap items-center justify-center gap-4 text-sm" role="group">
                            <button
                                className="rounded px-2 py-1 hover:bg-lightest-green aria-disabled:text-gray-600 max-md:min-h-11 max-md:min-w-24"
                                aria-disabled={activePage === 1 || isLoading}
                                onClick={() => { if (!isLoading && activePage > 1) setActivePage(activePage - 1); }}
                                type="button"
                            >
                                Previous
                            </button>
                            <span>Page {activePage}</span>
                            <button
                                className="rounded px-2 py-1 hover:bg-lightest-green aria-disabled:text-gray-600 max-md:min-h-11 max-md:min-w-24"
                                aria-disabled={!hasNextPage || isLoading}
                                onClick={() => { if (!isLoading && hasNextPage) setActivePage(activePage + 1); }}
                                type="button"
                            >
                                Next
                            </button>
                        </div>
                    </section>
                </div>
            </section>
        </div>
    );
}
