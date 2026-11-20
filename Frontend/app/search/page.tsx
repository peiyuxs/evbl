'use client';

import { useEffect, useState } from "react";
import type { PolicyCardData } from "@/components/policyCard";
import {
    getPolicyStatusLabel,
    getPolicyStatusSearchCriteria,
    getStateSearchAliases,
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

function createSearchCriteria(filters: SearchFilters) {
    const conditions: Record<string, unknown>[] = [];
    const searchQuery = filters.searchQuery.trim();

    if (searchQuery) {
        const searchOptions = searchableFields.map((field) => ({
            [field]: textSearch(searchQuery),
        }));

        for (const stateAlias of getStateSearchAliases(searchQuery)) {
            searchOptions.push({ "jurisdiction.state": textSearch(stateAlias) });
        }

        conditions.push({
            $or: searchOptions,
        });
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
    return policy.policy_id ?? policy._id ?? `${policy.title}-${policy.source?.source_url ?? ""}`;
}

type PolicyDetailsProps = {
    policy: PolicyResult;
    onClose: () => void;
};

function PolicyDetails({ policy, onClose }: PolicyDetailsProps) {
    const jurisdiction = policy.jurisdiction;
    const jurisdictionName = jurisdiction
        ? [jurisdiction.municipality, jurisdiction.county, jurisdiction.state]
            .filter(Boolean)
            .join(", ") || jurisdiction.level
        : "";
    const status = getPolicyStatusLabel(policy.status);

    return (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/20 p-4">
            <section
                aria-labelledby="policy-details-title"
                aria-modal="true"
                className="relative w-full max-w-xl rounded-xl border border-lightest-green bg-white p-6 shadow-xl"
                role="dialog"
            >
                <button
                    aria-label="Close policy details"
                    className="absolute right-3 top-2 text-xl text-gray-500 hover:text-darkest-green"
                    onClick={onClose}
                    type="button"
                >
                    ×
                </button>

                <h2 className="mb-3 pr-8 text-xl font-semibold text-title" id="policy-details-title">
                    {policy.title}
                </h2>
                {policy.description && <p className="mb-4 text-sm text-gray-700">{policy.description}</p>}

                <div className="mb-5 flex flex-wrap gap-3 text-sm text-gray-600">
                    {status && <span>Legislative stage: {status}</span>}
                    {jurisdictionName && <span>Jurisdiction: {jurisdictionName}</span>}
                    {policy.effective_date && <span>Effective: {policy.effective_date}</span>}
                    {policy.enacted_date && <span>Enacted: {policy.enacted_date}</span>}
                </div>

                {policy.source?.source_url && (
                    <a
                        className="inline-flex items-center gap-2 rounded-lg bg-button-light px-3 py-2 text-sm transition-colors hover:bg-button-dark hover:text-white"
                        href={policy.source.source_url}
                        rel="noreferrer"
                        target="_blank"
                    >
                        Read original policy <span aria-hidden="true">→</span>
                    </a>
                )}
            </section>
        </div>
    );
}

export default function SearchPage() {
    const [policies, setPolicies] = useState<PolicyResult[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [jurisdiction, setJurisdiction] = useState("all");
    const [topic, setTopic] = useState("all");
    const [status, setStatus] = useState("all");
    const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);
    const [activePage, setActivePage] = useState(1);
    const [selectedPolicy, setSelectedPolicy] = useState<PolicyResult | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState("");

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
                    setErrorMessage(
                        error instanceof Error
                            ? error.message
                            : "Could not load policies.",
                    );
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

    function toggleBookmark(policyId: string) {
        setBookmarkedIds((currentIds) =>
            currentIds.includes(policyId)
                ? currentIds.filter((id) => id !== policyId)
                : [...currentIds, policyId],
        );
    }

    function changeSearchQuery(value: string) {
        setSearchQuery(value);
        setActivePage(1);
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
        <main className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-white">
            {selectedPolicy && (
                <PolicyDetails
                    onClose={() => setSelectedPolicy(null)}
                    policy={selectedPolicy}
                />
            )}

            <div className="flex min-h-0 w-full flex-1 flex-col gap-6 overflow-hidden p-4 md:flex-row md:p-6">
                <aside className="w-full shrink-0 pt-2 md:sticky md:top-0 md:h-full md:w-1/4 md:max-w-xs md:overflow-y-auto">
                    <div className="rounded-xl border border-lightest-green bg-lightest-green p-4">
                        <h2 className="mb-4 text-lg font-semibold text-title">Filters</h2>

                        <label className="mb-4 block text-sm" htmlFor="jurisdiction">
                            <span className="mb-1 block font-medium">Jurisdiction</span>
                            <select
                                className="w-full rounded border border-lightest-green bg-white px-2 py-2"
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
                                className="w-full rounded border border-lightest-green bg-white px-2 py-2"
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
                                className="w-full rounded border border-lightest-green bg-white px-2 py-2"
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
                            </select>
                        </label>
                    </div>
                </aside>

                <section aria-label="Policy search results" className="flex min-h-0 min-w-0 flex-1 flex-col pt-2">
                    <label className="mb-4 block" htmlFor="policy-search">
                        <span className="sr-only">Search policies</span>
                        <input
                            className="w-full rounded border border-lightest-green bg-white px-3 py-2 focus:outline-none focus:ring-2 focus:ring-logo-green md:w-2/3 xl:w-1/2"
                            id="policy-search"
                            onChange={(event) => changeSearchQuery(event.target.value)}
                            placeholder="Search policies..."
                            type="search"
                            value={searchQuery}
                        />
                    </label>

                    <div className="mb-4 flex min-h-8 items-center justify-between gap-3">
                        <h1 className="text-2xl font-bold text-title">Policies</h1>
                        {(searchQuery || jurisdiction !== "all" || topic !== "all" || status !== "all") && (
                            <button
                                className="rounded px-3 py-1 text-sm text-darker-green hover:bg-lightest-green"
                                onClick={clearFilters}
                                type="button"
                            >
                                Clear filters
                            </button>
                        )}
                    </div>

                    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-2">
                        {isLoading && <p className="py-8 text-center" role="status">Searching policies...</p>}
                        {!isLoading && errorMessage && <p className="py-8 text-center" role="alert">{errorMessage}</p>}
                        {!isLoading && !errorMessage && policies.length === 0 && (
                            <p className="py-8 text-center text-gray-500">No matching policies found.</p>
                        )}

                        {!isLoading && !errorMessage && policies.length > 0 && (
                            <ul className="flex flex-col gap-4">
                                {policies.map((policy) => {
                                const policyId = getPolicyId(policy);
                                const policyStatus = getPolicyStatusLabel(policy.status);
                                const jurisdictionName = policy.jurisdiction
                                    ? [
                                        policy.jurisdiction.municipality,
                                        policy.jurisdiction.county,
                                        policy.jurisdiction.state,
                                    ].filter(Boolean).join(", ") || policy.jurisdiction.level
                                    : "";

                                return (
                                    <li
                                        className="relative flex min-h-28 gap-4 rounded-xl border border-lightest-green bg-background p-4 shadow-sm"
                                        key={policyId}
                                    >
                                        <div
                                            aria-hidden="true"
                                            className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-lightest-green text-2xl text-darker-green"
                                        >
                                            <svg className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M7 3.75h7l4.25 4.5v12H7a2 2 0 0 1-2-2v-12a2.5 2.5 0 0 1 2-2.5Z" />
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M14 4v5h4M8.5 13h6M8.5 16.5h6" />
                                            </svg>
                                        </div>

                                        <div className="flex min-w-0 flex-1 flex-col items-start gap-2 pr-8">
                                            <h2 className="text-left text-base font-bold text-title">{policy.title}</h2>
                                            {policyStatus && (
                                                <span className="rounded-full border border-lightest-green bg-lightest-green px-2 py-1 text-xs font-medium text-darkest-green">
                                                    {policyStatus}
                                                </span>
                                            )}
                                            {policy.description && (
                                                <p className="text-left text-sm text-gray-700">{policy.description}</p>
                                            )}
                                            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-600">
                                                {jurisdictionName && <span>Jurisdiction: {jurisdictionName}</span>}
                                                {policy.effective_date && <span>Effective: {policy.effective_date}</span>}
                                                {policy.enacted_date && <span>Enacted: {policy.enacted_date}</span>}
                                                {policy.source?.source_name && <span>Source: {policy.source.source_name}</span>}
                                            </div>
                                            <button
                                                className="button-dark mt-1 text-xs"
                                                onClick={() => setSelectedPolicy(policy)}
                                                type="button"
                                            >
                                                Details
                                            </button>
                                        </div>

                                        <button
                                            aria-label={
                                                bookmarkedIds.includes(policyId)
                                                    ? `Remove bookmark for ${policy.title}`
                                                    : `Bookmark ${policy.title}`
                                            }
                                            aria-pressed={bookmarkedIds.includes(policyId)}
                                            className={`absolute right-3 top-3 text-lg ${
                                                bookmarkedIds.includes(policyId)
                                                    ? "text-logo-green"
                                                    : "text-gray-400"
                                            }`}
                                            onClick={() => toggleBookmark(policyId)}
                                            type="button"
                                        >
                                            ★
                                        </button>
                                    </li>
                                );
                                })}
                            </ul>
                        )}
                    </div>

                    <div className="mt-8 flex items-center justify-center gap-4 text-sm">
                        <button
                            className="rounded px-2 py-1 hover:bg-lightest-green disabled:text-gray-400"
                            disabled={activePage === 1 || isLoading}
                            onClick={() => setActivePage((page) => Math.max(page - 1, 1))}
                            type="button"
                        >
                            Previous
                        </button>
                        <span>Page {activePage}</span>
                        <button
                            className="rounded px-2 py-1 hover:bg-lightest-green disabled:text-gray-400"
                            disabled={!hasNextPage || isLoading}
                            onClick={() => setActivePage((page) => page + 1)}
                            type="button"
                        >
                            Next
                        </button>
                    </div>
                </section>
            </div>
        </main>
    );
}
