"use client";

import { useState, type FormEvent } from "react";
import { PolicyCard } from "@/components/policyCard";
import { PolicyEditor } from "./PolicyEditor";
import {
  ADMIN_UPDATES_STORAGE_KEY,
  parseAdminUpdates,
  saveAdminUpdates,
  type AdminUpdate,
  useAdminUpdates,
} from "@/lib/adminUpdates";
import type { PolicySchema } from "@/lib/policySchema";

const navigationGroups = [
  {
    title: "Manage Data",
    items: ["Policies", "Updates", "Users"],
  },
  {
    title: "Statistics",
    items: ["Site Traffic", /*"AI Token Usage"*/],
  },
] as const;

type AdminSection = (typeof navigationGroups)[number]["items"][number];

type ReviewStatus = "Pending" | "Approved";
type ReviewFilter = "all" | "pending" | "approved";
type PolicySortOrder = "newest" | "oldest";
type LegiScanState = "NJ" | "CA";

type AdminPolicy = PolicySchema & {
  id: string;
  reviewStatus: ReviewStatus;
};

const samplePolicies: AdminPolicy[] = [
  {
    id: "demo-001",
    policy_id: null,
    doc_type: "Bill",
    title: "New Jersey Senate Bill S646",
    description:
      "Requires manufacturers of electric vehicles to establish and implement electric vehicle battery management plans.",
    status: "Introduced",
    last_action_date: "2026-01-13",
    effective_date: "",
    enacted_date: "",
    jurisdiction: {
      level: "State",
      state: "New Jersey",
      county: "",
      municipality: "",
    },
    identifiers: {
      official_num: "S646",
      bill_num: "S646",
      regulation_num: "",
    },
    source: {
      source_name: "Illustrative record",
      source_type: "Bill text",
      source_url: "",
    },
    data: null,
    reviewStatus: "Pending",
  },
  {
    id: "demo-002",
    policy_id: null,
    doc_type: "Policy",
    title: "Battery collection and recycling",
    description:
      "Collection and responsible handling of retired electric vehicle batteries.",
    status: "Introduced",
    last_action_date: "2026-02-04",
    effective_date: "",
    enacted_date: "",
    jurisdiction: {
      level: "State",
      state: "New Jersey",
      county: "",
      municipality: "",
    },
    identifiers: { official_num: "", bill_num: "", regulation_num: "" },
    source: {
      source_name: "Illustrative record",
      source_type: "Policy record",
      source_url: "",
    },
    data: null,
    reviewStatus: "Pending",
  },
  {
    id: "demo-003",
    policy_id: null,
    doc_type: "Policy",
    title: "Second-life battery applications",
    description:
      "Assessing retired batteries for use in stationary energy storage.",
    status: "Draft",
    last_action_date: "2026-02-18",
    effective_date: "",
    enacted_date: "",
    jurisdiction: {
      level: "State",
      state: "California",
      county: "",
      municipality: "",
    },
    identifiers: { official_num: "", bill_num: "", regulation_num: "" },
    source: {
      source_name: "Illustrative record",
      source_type: "Policy record",
      source_url: "",
    },
    data: null,
    reviewStatus: "Approved",
  },
];

export function AdminDashboard() {
  const [activeSection, setActiveSection] = useState<AdminSection>("Policies");
  const [policies, setPolicies] = useState(samplePolicies);
  const [newUpdateTitle, setNewUpdateTitle] = useState("");
  const [newUpdateText, setNewUpdateText] = useState("");
  const [editingUpdate, setEditingUpdate] = useState<AdminUpdate | null>(null);
  const [updateMessage, setUpdateMessage] = useState("");
  const [updateError, setUpdateError] = useState("");
  const adminUpdatesSnapshot = useAdminUpdates();
  const [editingPolicyId, setEditingPolicyId] = useState<string | null>(null);
  const [policySearchQuery, setPolicySearchQuery] = useState("");
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>("all");
  const [jurisdictionFilter, setJurisdictionFilter] = useState("all");
  const [stageFilter, setStageFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState<PolicySortOrder>("newest");
  const [legiScanState, setLegiScanState] = useState<LegiScanState>("NJ");
  const [legiScanQuery, setLegiScanQuery] = useState("");
  const [isSubmittingLegiScanQuery, setIsSubmittingLegiScanQuery] =
    useState(false);
  const [legiScanMessage, setLegiScanMessage] = useState("");
  const [legiScanError, setLegiScanError] = useState("");

  function publishUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = newUpdateTitle.trim();
    const description = newUpdateText.trim();

    if (!title || !description) {
      setUpdateError("Enter both a title and update text before publishing.");
      return;
    }

    const update: AdminUpdate = {
      id: `ADMIN-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      title,
      event: "Administrator update",
      description,
      status: "Admin update posted",
      sourceType: "Admin-created update",
    };

    try {
      const currentUpdates = parseAdminUpdates(
        window.localStorage.getItem(ADMIN_UPDATES_STORAGE_KEY),
      );
      const nextUpdates = [update, ...currentUpdates];
      saveAdminUpdates(nextUpdates);
      setNewUpdateTitle("");
      setNewUpdateText("");
      setUpdateError("");
      setUpdateMessage(
        "Update saved in this browser. It will appear on the Updates page.",
      );
    } catch {
      setUpdateMessage("");
      setUpdateError(
        "The update could not be saved in this browser. Please try again.",
      );
    }
  }

  function saveEditedUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editingUpdate) {
      return;
    }

    const updated = {
      ...editingUpdate,
      title: editingUpdate.title.trim(),
      event: editingUpdate.event.trim(),
      description: editingUpdate.description.trim(),
      status: editingUpdate.status.trim(),
      sourceType: editingUpdate.sourceType.trim(),
    };

    if (!updated.title || !updated.description) {
      setUpdateMessage("");
      setUpdateError("An update must have a title and description.");
      return;
    }

    try {
      saveAdminUpdates(
        adminUpdatesSnapshot.updates.map((update) =>
          update.id === updated.id ? updated : update,
        ),
      );
      setEditingUpdate(null);
      setUpdateError("");
      setUpdateMessage("Update saved and visible on the public Updates page.");
    } catch {
      setUpdateMessage("");
      setUpdateError("The update could not be saved in this browser.");
    }
  }

  function deleteUpdate(updateId: string) {
    const updateToDelete = adminUpdatesSnapshot.updates.find(
      (update) => update.id === updateId,
    );

    if (
      !updateToDelete ||
      !window.confirm(`Delete "${updateToDelete.title}" from the Updates page?`)
    ) {
      return;
    }

    try {
      saveAdminUpdates(
        adminUpdatesSnapshot.updates.filter((update) => update.id !== updateId),
      );
      if (editingUpdate?.id === updateId) {
        setEditingUpdate(null);
      }
      setUpdateError("");
      setUpdateMessage("Update deleted from the public Updates page.");
    } catch {
      setUpdateMessage("");
      setUpdateError("The update could not be deleted from this browser.");
    }
  }

  async function submitLegiScanQuery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = legiScanQuery.trim();

    if (!query) {
      setLegiScanMessage("");
      setLegiScanError("Enter a query before sending the request.");
      return;
    }

    setIsSubmittingLegiScanQuery(true);
    setLegiScanMessage("");
    setLegiScanError("");

    try {
      const response = await fetch("/api/admin/legiscan/generate-policies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: legiScanState, query }),
      });
      const responseText = await response.text();
      let responseBody: unknown;

      if (responseText) {
        try {
          responseBody = JSON.parse(responseText);
        } catch {
          responseBody = responseText;
        }
      }

      const responseMessage =
        typeof responseBody === "string"
          ? responseBody
          : typeof responseBody === "object" &&
              responseBody !== null &&
              "detail" in responseBody &&
              typeof responseBody.detail === "string"
            ? responseBody.detail
            : typeof responseBody === "object" &&
                responseBody !== null &&
                "message" in responseBody &&
                typeof responseBody.message === "string"
              ? responseBody.message
              : "";

      if (!response.ok) {
        throw new Error(
          responseMessage || `The request failed with status ${response.status}.`,
        );
      }

      setLegiScanMessage(
        responseMessage || "The backend completed the policy request.",
      );
    } catch (error) {
      setLegiScanError(
        error instanceof Error
          ? error.message
          : "The backend policy request could not be completed.",
      );
    } finally {
      setIsSubmittingLegiScanQuery(false);
    }
  }

  const jurisdictions = [
    ...new Set(
      policies
        .map((policy) => policy.jurisdiction?.state)
        .filter((state): state is string => Boolean(state)),
    ),
  ].sort();
  const legislativeStages = [
    ...new Set(
      policies
        .map((policy) => String(policy.status ?? "").trim())
        .filter(Boolean),
    ),
  ].sort();
  const normalizedSearch = policySearchQuery.trim().toLocaleLowerCase();
  const visiblePolicies = policies
    .filter((policy) => {
      const jurisdiction = policy.jurisdiction?.state ?? "";
      const legislativeStage = String(policy.status ?? "");
      const searchableText = [
        policy.title,
        policy.description,
        jurisdiction,
        legislativeStage,
        policy.last_action_date,
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase();
      const matchesSearch = searchableText.includes(normalizedSearch);
      const matchesReviewStatus =
        reviewFilter === "all" ||
        (reviewFilter === "approved"
          ? policy.reviewStatus === "Approved"
          : policy.reviewStatus === "Pending");
      const matchesJurisdiction =
        jurisdictionFilter === "all" || jurisdiction === jurisdictionFilter;
      const matchesStage =
        stageFilter === "all" || legislativeStage === stageFilter;

      return (
        matchesSearch &&
        matchesReviewStatus &&
        matchesJurisdiction &&
        matchesStage
      );
    })
    .sort((first, second) => {
      const dateComparison = (first.last_action_date ?? "").localeCompare(
        second.last_action_date ?? "",
      );

      return sortOrder === "newest" ? -dateComparison : dateComparison;
    });

  return (
    <div className="min-h-[calc(100vh-12rem)] bg-background px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8">
          <h1 className="text-title font-semibold">Admin Dashboard</h1>
          <p className="mt-3 max-w-2xl text-gray-600">
            Manage site data and review usage statistics.
          </p>
        </header>

        <div className="grid gap-6 md:grid-cols-[15rem_minmax(0,1fr)]">
          <aside
            aria-label="Admin sections"
            className="h-fit rounded-xl border border-lightest-green bg-white p-4 shadow-sm"
          >
            <div className="mb-4 border-b border-lightest-green px-2 pb-4">
              <p className="font-semibold text-darkest-green">Control Panel</p>
            </div>

            <div className="space-y-6">
              {navigationGroups.map((group) => (
                <section key={group.title} aria-labelledby={`group-${group.title}`}>
                  <h2
                    id={`group-${group.title}`}
                    className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-gray-500"
                  >
                    {group.title}
                  </h2>
                  <ul className="space-y-1">
                    {group.items.map((item) => {
                      const isActive = item === activeSection;

                      return (
                        <li key={item}>
                          <button
                            type="button"
                            aria-current={isActive ? "page" : undefined}
                            onClick={() => setActiveSection(item)}
                            className={`w-full rounded-lg px-3 py-2 text-left text-sm font-medium ${
                              isActive
                                ? "bg-lightest-green text-darkest-green"
                                : "bg-transparent text-gray-700 hover:bg-gray-50"
                            }`}
                          >
                            {item}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          </aside>

          <section
            aria-labelledby="section-heading"
            className="min-h-80 rounded-xl border border-lightest-green bg-white p-6 shadow-sm sm:p-8"
          >
            <div className="border-b border-lightest-green pb-5">
              <p className="text-sm font-medium text-darker-green">
                {navigationGroups.find((group) =>
                  group.items.some((item) => item === activeSection),
                )?.title}
              </p>
              <h2
                id="section-heading"
                className="mt-1 text-2xl font-semibold text-darkest-green"
              >
                {activeSection}
              </h2>
            </div>
            {activeSection === "Policies" ? (
              <div className="space-y-5 pt-6">
                <p className="text-sm text-gray-500">
                  Search the backend for LegiScan policies, or use the filters
                  below to review the illustrative sample records.
                </p>
                <form
                  aria-label="Search LegiScan policies"
                  className="grid gap-3 rounded-xl border border-lightest-green bg-gray-50 p-4 sm:grid-cols-[12rem_minmax(0,1fr)_auto] sm:items-end"
                  onSubmit={submitLegiScanQuery}
                >
                  <label>
                    <span className="mb-1 block text-sm font-medium text-gray-700">
                      State
                    </span>
                    <select
                      value={legiScanState}
                      onChange={(event) =>
                        setLegiScanState(event.target.value as LegiScanState)
                      }
                      className="w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm text-gray-800"
                    >
                      <option value="NJ">New Jersey (NJ)</option>
                      <option value="CA">California (CA)</option>
                    </select>
                  </label>
                  <label>
                    <span className="mb-1 block text-sm font-medium text-gray-700">
                      Query
                    </span>
                    <input
                      type="search"
                      value={legiScanQuery}
                      onChange={(event) => setLegiScanQuery(event.target.value)}
                      placeholder="Search legislation..."
                      className="w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm text-gray-800 placeholder:text-gray-400"
                    />
                  </label>
                  <button
                    className="button-dark text-sm disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={isSubmittingLegiScanQuery}
                    type="submit"
                  >
                    {isSubmittingLegiScanQuery ? "Searching..." : "Search backend"}
                  </button>
                </form>
                {legiScanError && (
                  <p className="text-sm text-red-700" role="alert">
                    {legiScanError}
                  </p>
                )}
                {legiScanMessage && (
                  <p className="text-sm text-darker-green" role="status">
                    {legiScanMessage}
                  </p>
                )}
                <div
                  role="search"
                  aria-label="Filter policies"
                  className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6"
                >
                  <label className="xl:col-span-2">
                    <span className="mb-1 block text-sm font-medium text-gray-700">
                      Search policies
                    </span>
                    <input
                      type="search"
                      value={policySearchQuery}
                      onChange={(event) => setPolicySearchQuery(event.target.value)}
                      placeholder="Search title, summary, jurisdiction..."
                      className="w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm text-gray-800 placeholder:text-gray-400"
                    />
                  </label>
                  <label>
                    <span className="mb-1 block text-sm font-medium text-gray-700">
                      Review status
                    </span>
                    <select
                      value={reviewFilter}
                      onChange={(event) =>
                        setReviewFilter(event.target.value as ReviewFilter)
                      }
                      className="w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm text-gray-800"
                    >
                      <option value="all">All statuses</option>
                      <option value="pending">Pending</option>
                      <option value="approved">Approved</option>
                    </select>
                  </label>
                  <label>
                    <span className="mb-1 block text-sm font-medium text-gray-700">
                      Jurisdiction
                    </span>
                    <select
                      value={jurisdictionFilter}
                      onChange={(event) =>
                        setJurisdictionFilter(event.target.value)
                      }
                      className="w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm text-gray-800"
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
                    <span className="mb-1 block text-sm font-medium text-gray-700">
                      Sort by last action
                    </span>
                    <select
                      value={sortOrder}
                      onChange={(event) =>
                        setSortOrder(event.target.value as PolicySortOrder)
                      }
                      className="w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm text-gray-800"
                    >
                      <option value="newest">Newest first</option>
                      <option value="oldest">Oldest first</option>
                    </select>
                  </label>
                  <label>
                    <span className="mb-1 block text-sm font-medium text-gray-700">
                      Legislative stage
                    </span>
                    <select
                      value={stageFilter}
                      onChange={(event) => setStageFilter(event.target.value)}
                      className="w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm text-gray-800"
                    >
                      <option value="all">All stages</option>
                      {legislativeStages.map((stage) => (
                        <option key={stage} value={stage}>
                          {stage}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <p className="text-sm text-gray-500" aria-live="polite">
                  Showing {visiblePolicies.length} of {policies.length} policies
                </p>
                {visiblePolicies.length > 0 ? (
                  visiblePolicies.map((policy) => (
                  <div key={policy.id} className="space-y-3">
                    <PolicyCard
                      policy={policy}
                      titleBadge={
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${
                            policy.reviewStatus === "Approved"
                              ? "bg-lightest-green text-darkest-green"
                              : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {policy.reviewStatus}
                        </span>
                      }
                      footerActions={
                        <>
                          <button
                            type="button"
                            className="button-light text-sm"
                            onClick={() => setEditingPolicyId(policy.id)}
                          >
                            Edit Policy
                          </button>
                          <button
                            type="button"
                            className={
                              policy.reviewStatus === "Approved"
                                ? "button-light text-sm"
                                : "button-dark text-sm"
                            }
                            onClick={() =>
                              setPolicies((currentPolicies) =>
                                currentPolicies.map((currentPolicy) =>
                                  currentPolicy.id === policy.id
                                    ? {
                                        ...currentPolicy,
                                        reviewStatus:
                                          currentPolicy.reviewStatus === "Approved"
                                            ? "Pending"
                                            : "Approved",
                                      }
                                    : currentPolicy,
                                ),
                              )
                            }
                          >
                            {policy.reviewStatus === "Approved"
                              ? "Mark Pending"
                              : "Approve"}
                          </button>
                        </>
                      }
                    />
                    {editingPolicyId === policy.id && (
                      <PolicyEditor
                        key={policy.id}
                        policy={policy}
                        onCancel={() => setEditingPolicyId(null)}
                        onSave={(updatedPolicy) => {
                          setPolicies((currentPolicies) =>
                            currentPolicies.map((currentPolicy) =>
                              currentPolicy.id === policy.id
                                ? { ...currentPolicy, ...updatedPolicy }
                                : currentPolicy,
                            ),
                          );
                          setEditingPolicyId(null);
                        }}
                      />
                    )}
                  </div>
                  ))
                ) : (
                  <p className="rounded-xl border border-lightest-green bg-white px-4 py-8 text-center text-sm text-gray-500">
                    No policies match your search and filters.
                  </p>
                )}
              </div>
            ) : activeSection === "Updates" ? (
              <div className="space-y-5 pt-6">
                <p className="text-sm text-gray-500">
                  Create, edit, or delete any update shown in the public feed.
                  Changes are saved in this browser only.
                </p>
                {adminUpdatesSnapshot.error && (
                  <p className="text-sm text-red-700" role="alert">
                    Updates could not be loaded from this browser.
                  </p>
                )}
                {updateError && (
                  <p className="text-sm text-red-700" role="alert">
                    {updateError}
                  </p>
                )}
                {updateMessage && (
                  <p className="text-sm text-darker-green" role="status">
                    {updateMessage}
                  </p>
                )}
                <form
                  className="w-full space-y-4 rounded-xl border border-lightest-green bg-white p-5 shadow-sm"
                  onSubmit={publishUpdate}
                >
                  <div>
                    <label
                      htmlFor="new-update-title"
                      className="mb-1 block text-sm font-medium text-darkest-green"
                    >
                      Update title
                    </label>
                    <input
                      id="new-update-title"
                      type="text"
                      required
                      maxLength={120}
                      value={newUpdateTitle}
                      onChange={(event) => setNewUpdateTitle(event.target.value)}
                      className="w-full rounded-lg border border-lightest-green bg-gray-50 px-3 py-2 text-sm text-gray-800"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="new-update-text"
                      className="mb-1 block text-sm font-medium text-darkest-green"
                    >
                      Update text
                    </label>
                    <textarea
                      id="new-update-text"
                      rows={5}
                      required
                      maxLength={2000}
                      value={newUpdateText}
                      onChange={(event) => setNewUpdateText(event.target.value)}
                      className="w-full rounded-lg border border-lightest-green bg-gray-50 px-3 py-2 text-sm text-gray-800"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button className="button-dark" type="submit">
                      Publish update
                    </button>
                  </div>
                </form>

                <section aria-labelledby="manage-updates-heading" className="space-y-3">
                  <h3
                    className="text-lg font-semibold text-darkest-green"
                    id="manage-updates-heading"
                  >
                    Update posts ({adminUpdatesSnapshot.updates.length})
                  </h3>
                  {adminUpdatesSnapshot.updates.length === 0 ? (
                    <p className="rounded-xl border border-lightest-green bg-white px-4 py-8 text-center text-sm text-gray-500">
                      No update posts are available.
                    </p>
                  ) : (
                    adminUpdatesSnapshot.updates.map((update) => (
                      <article
                        className="space-y-3 rounded-xl border border-lightest-green bg-white p-4 shadow-sm"
                        key={update.id}
                      >
                        {editingUpdate?.id === update.id ? (
                          <form
                            className="grid gap-3 sm:grid-cols-2"
                            onSubmit={saveEditedUpdate}
                          >
                            <label>
                              <span className="mb-1 block text-sm font-medium text-gray-700">
                                Date
                              </span>
                              <input
                                type="date"
                                required
                                value={editingUpdate.date}
                                onChange={(event) =>
                                  setEditingUpdate((current) =>
                                    current
                                      ? { ...current, date: event.target.value }
                                      : current,
                                  )
                                }
                                className="w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm text-gray-800"
                              />
                            </label>
                            <label>
                              <span className="mb-1 block text-sm font-medium text-gray-700">
                                Title
                              </span>
                              <input
                                type="text"
                                required
                                maxLength={120}
                                value={editingUpdate.title}
                                onChange={(event) =>
                                  setEditingUpdate((current) =>
                                    current
                                      ? { ...current, title: event.target.value }
                                      : current,
                                  )
                                }
                                className="w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm text-gray-800"
                              />
                            </label>
                            <label>
                              <span className="mb-1 block text-sm font-medium text-gray-700">
                                Event
                              </span>
                              <input
                                type="text"
                                required
                                value={editingUpdate.event}
                                onChange={(event) =>
                                  setEditingUpdate((current) =>
                                    current
                                      ? { ...current, event: event.target.value }
                                      : current,
                                  )
                                }
                                className="w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm text-gray-800"
                              />
                            </label>
                            <label>
                              <span className="mb-1 block text-sm font-medium text-gray-700">
                                Status
                              </span>
                              <input
                                type="text"
                                required
                                value={editingUpdate.status}
                                onChange={(event) =>
                                  setEditingUpdate((current) =>
                                    current
                                      ? { ...current, status: event.target.value }
                                      : current,
                                  )
                                }
                                className="w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm text-gray-800"
                              />
                            </label>
                            <label className="sm:col-span-2">
                              <span className="mb-1 block text-sm font-medium text-gray-700">
                                Description
                              </span>
                              <textarea
                                required
                                maxLength={2000}
                                rows={4}
                                value={editingUpdate.description}
                                onChange={(event) =>
                                  setEditingUpdate((current) =>
                                    current
                                      ? {
                                          ...current,
                                          description: event.target.value,
                                        }
                                      : current,
                                  )
                                }
                                className="w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm text-gray-800"
                              />
                            </label>
                            <label className="sm:col-span-2">
                              <span className="mb-1 block text-sm font-medium text-gray-700">
                                Source type
                              </span>
                              <input
                                type="text"
                                required
                                value={editingUpdate.sourceType}
                                onChange={(event) =>
                                  setEditingUpdate((current) =>
                                    current
                                      ? {
                                          ...current,
                                          sourceType: event.target.value,
                                        }
                                      : current,
                                  )
                                }
                                className="w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm text-gray-800"
                              />
                            </label>
                            <div className="flex justify-end gap-2 sm:col-span-2">
                              <button
                                className="button-light"
                                onClick={() => setEditingUpdate(null)}
                                type="button"
                              >
                                Cancel
                              </button>
                              <button className="button-dark" type="submit">
                                Save changes
                              </button>
                            </div>
                          </form>
                        ) : (
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-darker-green">
                                {update.id} · {update.date}
                              </p>
                              <h4 className="mt-1 font-semibold text-darkest-green">
                                {update.title}
                              </h4>
                              <p className="mt-1 text-sm text-gray-600">
                                {update.description}
                              </p>
                              <p className="mt-2 text-xs text-gray-500">
                                {update.event} · {update.status} · {update.sourceType}
                              </p>
                            </div>
                            <div className="flex shrink-0 gap-2">
                              <button
                                className="button-light text-sm"
                                onClick={() => {
                                  setEditingUpdate({ ...update });
                                  setUpdateError("");
                                  setUpdateMessage("");
                                }}
                                type="button"
                              >
                                Edit
                              </button>
                              <button
                                className="button-light text-sm text-red-700"
                                onClick={() => deleteUpdate(update.id)}
                                type="button"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        )}
                      </article>
                    ))
                  )}
                </section>
              </div>
            ) : (
              <div className="flex min-h-56 items-center justify-center py-8 text-center">
                <div>
                  <p className="font-medium text-gray-800">
                    {activeSection} tools will appear here
                  </p>
                  <p className="mt-2 max-w-md text-sm text-gray-500">
                    This section is ready to be connected to its management
                    interface and data.
                  </p>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}