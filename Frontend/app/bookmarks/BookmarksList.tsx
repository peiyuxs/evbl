"use client";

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
        <div className="flex flex-col gap-4">
            <div
                aria-label="Search and filter bookmarks"
                className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
                role="search"
            >
                <label className="sm:col-span-2">
                    <span className="mb-1 block text-sm font-medium text-title">
                        Search bookmarks
                    </span>
                    <input
                        className="w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-base text-gray-800 md:text-sm"
                        onChange={(event) => setSearchQuery(event.target.value)}
                        placeholder="Search title, description, jurisdiction..."
                        type="search"
                        value={searchQuery}
                    />
                </label>

                <label>
                    <span className="mb-1 block text-sm font-medium text-title">
                        Jurisdiction
                    </span>
                    <select
                        className="w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-base text-gray-800 md:text-sm"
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

                <label>
                    <span className="mb-1 block text-sm font-medium text-title">
                        Legislative stage
                    </span>
                    <select
                        className="w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-base text-gray-800 md:text-sm"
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

                <label>
                    <span className="mb-1 block text-sm font-medium text-title">
                        Sort by
                    </span>
                    <select
                        className="w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-base text-gray-800 md:text-sm"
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

            <p aria-live="polite" className="text-sm">
                Showing {filteredPolicies.length} of {policies.length} bookmarked{" "}
                {policies.length === 1 ? "policy" : "policies"}
            </p>

            {filteredPolicies.length > 0 ? (
                <ul className="space-y-4">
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
    );
}
