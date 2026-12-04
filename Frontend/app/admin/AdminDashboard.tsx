"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { PolicyCard } from "@/components/policyCard";
import { PolicyEditor } from "./PolicyEditor";
import { UsersPanel } from "./UsersPanel";
import {
  ADMIN_UPDATES_STORAGE_KEY,
  parseAdminUpdates,
  saveAdminUpdates,
  type AdminUpdate,
  useAdminUpdates,
} from "@/lib/adminUpdates";
import {
  extractApiErrorMessage,
  getPolicyObjectId,
  readApiPayload,
} from "@/lib/policyId";
import type { PolicySchema } from "@/lib/policySchema";
import { useBookmarks } from "@/lib/useBookmarks";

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

function toAdminPolicy(policy: PolicySchema, index: number): AdminPolicy {
  const objectId = getPolicyObjectId(policy);
  return {
    ...policy,
    id: objectId ?? `${policy.title || "policy"}-${index}`,
    reviewStatus: policy.approved === true ? "Approved" : "Pending",
  };
}

function buildPolicyUpdatePayload(policy: PolicySchema) {
  return {
    doc_type: policy.doc_type ?? "",
    title: policy.title ?? "",
    description: policy.description ?? "",
    status: String(policy.status ?? ""),
    last_action_date: policy.last_action_date ?? "",
    effective_date: policy.effective_date ?? "",
    enacted_date: policy.enacted_date ?? "",
    jurisdiction: {
      level: policy.jurisdiction?.level ?? "",
      state: policy.jurisdiction?.state ?? "",
      county: policy.jurisdiction?.county ?? "",
      municipality: policy.jurisdiction?.municipality ?? "",
    },
    identifiers: {
      official_num: policy.identifiers?.official_num ?? "",
      bill_num: policy.identifiers?.bill_num ?? "",
      regulation_num: policy.identifiers?.regulation_num ?? "",
    },
    source: {
      source_name: policy.source?.source_name ?? "",
      source_type: policy.source?.source_type ?? "",
      source_url: policy.source?.source_url ?? "",
    },
    data: policy.data ?? null,
  };
}

export function AdminDashboard() {
  const [activeSection, setActiveSection] = useState<AdminSection>("Policies");
  const [policies, setPolicies] = useState<AdminPolicy[]>([]);
  const [isLoadingPolicies, setIsLoadingPolicies] = useState(true);
  const [policiesError, setPoliciesError] = useState("");
  const [policyActionMessage, setPolicyActionMessage] = useState("");
  const [policyActionError, setPolicyActionError] = useState("");
  const [updatingPolicyId, setUpdatingPolicyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [newUpdateTitle, setNewUpdateTitle] = useState("");
  const [newUpdateText, setNewUpdateText] = useState("");
  const [editingUpdate, setEditingUpdate] = useState<AdminUpdate | null>(null);
  const [updateMessage, setUpdateMessage] = useState("");
  const [updateError, setUpdateError] = useState("");
  const adminUpdatesSnapshot = useAdminUpdates();
  const [editingPolicyId, setEditingPolicyId] = useState<string | null>(null);
  const [isSavingPolicy, setIsSavingPolicy] = useState(false);
  const [editorSaveError, setEditorSaveError] = useState("");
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
  const { bookmarkedIds, bookmarkError, toggleBookmark } = useBookmarks();

  const fetchPoliciesData = useCallback(async (signal?: AbortSignal) => {
    const response = await fetch("/api/admin/policies", {
      method: "GET",
      cache: "no-store",
      signal,
    });
    const payload = await readApiPayload(response);

    if (!response.ok) {
      throw new Error(
        extractApiErrorMessage(
          payload,
          `Could not load policies (status ${response.status}).`,
        ),
      );
    }

    if (!Array.isArray(payload)) {
      throw new Error("The admin policies response was not a list.");
    }

    return (payload as PolicySchema[]).map((policy, index) =>
      toAdminPolicy(policy, index),
    );
  }, []);

  const loadPolicies = useCallback(async () => {
    setIsLoadingPolicies(true);
    setPoliciesError("");

    try {
      const nextPolicies = await fetchPoliciesData();
      setPolicies(nextPolicies);
    } catch (error) {
      setPoliciesError(
        error instanceof Error ? error.message : "Could not load policies.",
      );
      setPolicies([]);
    } finally {
      setIsLoadingPolicies(false);
    }
  }, [fetchPoliciesData]);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    async function loadInitialPolicies() {
      try {
        const nextPolicies = await fetchPoliciesData(controller.signal);
        if (isActive) {
          setPolicies(nextPolicies);
          setPoliciesError("");
        }
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }
        if (isActive) {
          setPoliciesError(
            error instanceof Error ? error.message : "Could not load policies.",
          );
          setPolicies([]);
        }
      } finally {
        if (isActive) {
          setIsLoadingPolicies(false);
        }
      }
    }

    void loadInitialPolicies();
    return () => {
      isActive = false;
      controller.abort();
    };
  }, [fetchPoliciesData]);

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
      const responseBody = await readApiPayload(response);
      const hasBackendError =
        typeof responseBody === "object" &&
        responseBody !== null &&
        "error" in responseBody &&
        typeof responseBody.error === "string" &&
        responseBody.error.trim().length > 0;

      if (!response.ok || hasBackendError) {
        throw new Error(
          extractApiErrorMessage(
            responseBody,
            `The request failed with status ${response.status}.`,
          ),
        );
      }

      const generatedCount =
        typeof responseBody === "object" &&
        responseBody !== null &&
        "policies_generated" in responseBody &&
        typeof responseBody.policies_generated === "number"
          ? responseBody.policies_generated
          : null;

      setLegiScanMessage(
        generatedCount !== null
          ? `Fetched ${generatedCount} ${generatedCount === 1 ? "policy" : "policies"} from LegiScan.`
          : extractApiErrorMessage(
              responseBody,
              "The backend completed the policy request.",
            ),
      );

      if (generatedCount === null || generatedCount > 0) {
        await loadPolicies();
      }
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

  async function togglePolicyApproval(policy: AdminPolicy) {
    const objectId = getPolicyObjectId(policy);
    if (!objectId) {
      setPolicyActionError("This policy does not have a valid database ID.");
      return;
    }

    const nextApproved = policy.reviewStatus !== "Approved";
    setUpdatingPolicyId(policy.id);
    setPolicyActionMessage("");
    setPolicyActionError("");

    try {
      const response = nextApproved
        ? await fetch(
            `/api/admin/policies/${encodeURIComponent(objectId)}/approve`,
            { method: "POST", cache: "no-store" },
          )
        : await fetch(`/api/admin/policies/${encodeURIComponent(objectId)}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ approved: false }),
            cache: "no-store",
          });
      const payload = await readApiPayload(response);

      if (!response.ok) {
        throw new Error(
          extractApiErrorMessage(
            payload,
            `Could not update approval status (status ${response.status}).`,
          ),
        );
      }

      setPolicies((currentPolicies) =>
        currentPolicies.map((currentPolicy) =>
          currentPolicy.id === policy.id
            ? {
                ...currentPolicy,
                approved: nextApproved,
                reviewStatus: nextApproved ? "Approved" : "Pending",
              }
            : currentPolicy,
        ),
      );
      setPolicyActionMessage(
        nextApproved
          ? `Approved "${policy.title}".`
          : `Marked "${policy.title}" as pending.`,
      );
    } catch (error) {
      setPolicyActionError(
        error instanceof Error
          ? error.message
          : "Could not update policy status.",
      );
    } finally {
      setUpdatingPolicyId(null);
    }
  }

  async function saveEditedPolicy(policyId: string, updatedPolicy: PolicySchema) {
    const objectId = getPolicyObjectId(updatedPolicy) ?? (getPolicyObjectId({ _id: policyId }) ?? null);
    if (!objectId) {
      setEditorSaveError("This policy does not have a valid database ID.");
      return;
    }

    setIsSavingPolicy(true);
    setEditorSaveError("");
    setPolicyActionMessage("");
    setPolicyActionError("");

    try {
      const response = await fetch(
        `/api/admin/policies/${encodeURIComponent(objectId)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(buildPolicyUpdatePayload(updatedPolicy)),
          cache: "no-store",
        },
      );
      const payload = await readApiPayload(response);

      if (!response.ok) {
        throw new Error(
          extractApiErrorMessage(
            payload,
            `Could not save policy changes (status ${response.status}).`,
          ),
        );
      }

      const savedRecord =
        typeof payload === "object" && payload !== null
          ? (payload as PolicySchema)
          : updatedPolicy;

      setPolicies((currentPolicies) =>
        currentPolicies.map((currentPolicy, index) =>
          currentPolicy.id === policyId
            ? toAdminPolicy({ ...currentPolicy, ...savedRecord }, index)
            : currentPolicy,
        ),
      );
      setEditingPolicyId(null);
      setPolicyActionMessage(`Saved changes to "${savedRecord.title ?? updatedPolicy.title}".`);
    } catch (error) {
      setEditorSaveError(
        error instanceof Error ? error.message : "Could not save policy changes.",
      );
    } finally {
      setIsSavingPolicy(false);
    }
  }

  async function deletePolicy(policy: AdminPolicy) {
    const objectId = getPolicyObjectId(policy);
    if (!objectId) {
      setPolicyActionError("This policy does not have a valid database ID.");
      return;
    }

    setUpdatingPolicyId(policy.id);
    setPolicyActionMessage("");
    setPolicyActionError("");

    try {
      const response = await fetch(
        `/api/admin/policies/${encodeURIComponent(objectId)}`,
        { method: "DELETE", cache: "no-store" },
      );

      if (!response.ok) {
        const payload = await readApiPayload(response);
        throw new Error(
          extractApiErrorMessage(
            payload,
            `Could not delete policy (status ${response.status}).`,
          ),
        );
      }

      setPolicies((currentPolicies) =>
        currentPolicies.filter((current) => current.id !== policy.id),
      );
      if (editingPolicyId === policy.id) {
        setEditingPolicyId(null);
      }
      setConfirmDeleteId(null);
      setPolicyActionMessage(`Deleted "${policy.title}".`);
    } catch (error) {
      setPolicyActionError(
        error instanceof Error ? error.message : "Could not delete policy.",
      );
    } finally {
      setUpdatingPolicyId(null);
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
            <div className="mb-4 hidden border-b border-lightest-green px-2 pb-4 md:block">
              <p className="font-semibold text-darkest-green">Control Panel</p>
            </div>

            <div className="space-y-6 max-md:flex max-md:flex-wrap max-md:gap-x-8 max-md:gap-y-4 max-md:space-y-0">
              {navigationGroups.map((group) => (
                <section key={group.title} aria-labelledby={`group-${group.title}`}>
                  <h2
                    id={`group-${group.title}`}
                    className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-gray-600"
                  >
                    {group.title}
                  </h2>
                  <ul className="space-y-1 max-md:flex max-md:flex-wrap max-md:gap-2 max-md:space-y-0">
                    {group.items.map((item) => {
                      const isActive = item === activeSection;

                      return (
                        <li key={item}>
                          <button
                            type="button"
                            aria-current={isActive ? "page" : undefined}
                            onClick={() => setActiveSection(item)}
                            className={`w-full rounded-lg px-3 py-2 text-left text-sm font-medium max-md:min-h-11 max-md:w-auto ${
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
            className="min-h-80 rounded-xl border border-lightest-green bg-white p-4 shadow-sm sm:p-8"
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
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-gray-600">
                    Search LegiScan to import new policies, or review, edit,
                    approve, and delete stored policies.
                  </p>
                  <button
                    className="button-light text-sm disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={isLoadingPolicies}
                    onClick={() => void loadPolicies()}
                    type="button"
                  >
                    {isLoadingPolicies ? "Refreshing..." : "Refresh policies"}
                  </button>
                </div>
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
                      className="w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-base text-gray-800 md:text-sm"
                    >
                      <option value="NJ">New Jersey (NJ)</option>
                      <option value="CA">California (CA)</option>
                    </select>
                  </label>
                  <label>
                    <span className="mb-1 block text-sm font-medium text-gray-700">
                      Legislation search terms (required)
                    </span>
                    <input
                      required
                      type="search"
                      value={legiScanQuery}
                      onChange={(event) => setLegiScanQuery(event.target.value)}
                      placeholder="Search legislation..."
                      className="w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-base text-gray-800 md:text-sm placeholder:text-gray-600"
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
                      className="w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-base text-gray-800 md:text-sm placeholder:text-gray-600"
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
                      className="w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-base text-gray-800 md:text-sm"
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
                      className="w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-base text-gray-800 md:text-sm"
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
                      className="w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-base text-gray-800 md:text-sm"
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
                      className="w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-base text-gray-800 md:text-sm"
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
                <p className="text-sm text-gray-600" aria-live="polite">
                  {isLoadingPolicies
                    ? "Loading policies from backend..."
                    : `Showing ${visiblePolicies.length} of ${policies.length} policies`}
                </p>
                {policiesError && (
                  <p className="text-sm text-red-700" role="alert">
                    {policiesError}
                  </p>
                )}
                {policyActionError && (
                  <p className="text-sm text-red-700" role="alert">
                    {policyActionError}
                  </p>
                )}
                {bookmarkError && (
                  <p className="text-sm text-red-700" role="alert">
                    {bookmarkError}
                  </p>
                )}
                {policyActionMessage && (
                  <p className="text-sm text-darker-green" role="status">
                    {policyActionMessage}
                  </p>
                )}
                {isLoadingPolicies ? (
                  <p className="rounded-xl border border-lightest-green bg-white px-4 py-8 text-center text-sm text-gray-500">
                    Loading policies...
                  </p>
                ) : visiblePolicies.length > 0 ? (
                  visiblePolicies.map((policy) => {
                    const policyObjectId = getPolicyObjectId(policy);
                    const isUpdating = updatingPolicyId === policy.id;
                    const isConfirmingDelete = confirmDeleteId === policy.id;

                    return (
                      <div key={policy.id} className="space-y-3">
                        <PolicyCard
                          headingLevel="h3"
                          isBookmarked={
                            policyObjectId
                              ? bookmarkedIds.includes(policyObjectId)
                              : undefined
                          }
                          onBookmark={
                            policyObjectId
                              ? () => void toggleBookmark(policyObjectId)
                              : undefined
                          }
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
                                onClick={() => {
                                  setEditorSaveError("");
                                  setEditingPolicyId(policy.id);
                                }}
                              >
                                Edit Policy
                              </button>
                              <button
                                type="button"
                                disabled={isUpdating}
                                className={
                                  policy.reviewStatus === "Approved"
                                    ? "button-light text-sm disabled:cursor-not-allowed disabled:opacity-60"
                                    : "button-dark text-sm disabled:cursor-not-allowed disabled:opacity-60"
                                }
                                onClick={() => void togglePolicyApproval(policy)}
                              >
                                {isUpdating
                                  ? "Updating..."
                                  : policy.reviewStatus === "Approved"
                                    ? "Mark Pending"
                                    : "Approve"}
                              </button>
                              {isConfirmingDelete ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={isUpdating}
                                    className="rounded-lg bg-red-700 px-3 py-2 text-sm text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-60"
                                    onClick={() => void deletePolicy(policy)}
                                  >
                                    {isUpdating ? "Deleting..." : "Confirm delete"}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isUpdating}
                                    className="button-light text-sm"
                                    onClick={() => setConfirmDeleteId(null)}
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isUpdating}
                                  className="rounded-lg border border-red-300 bg-white px-3 py-2 text-sm text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                                  onClick={() => setConfirmDeleteId(policy.id)}
                                >
                                  Delete
                                </button>
                              )}
                            </>
                          }
                        />
                        {editingPolicyId === policy.id && (
                          <PolicyEditor
                            key={policy.id}
                            policy={policy}
                            isSaving={isSavingPolicy}
                            saveError={editorSaveError}
                            onCancel={() => {
                              setEditorSaveError("");
                              setEditingPolicyId(null);
                            }}
                            onSave={(updatedPolicy) =>
                              saveEditedPolicy(policy.id, updatedPolicy)
                            }
                          />
                        )}
                      </div>
                    );
                  })
                ) : (
                  <p className="rounded-xl border border-lightest-green bg-white px-4 py-8 text-center text-sm text-gray-500">
                    {policiesError
                      ? "Policies could not be loaded from the backend."
                      : "No policies match your search and filters."}
                  </p>
                )}
              </div>
            ) : activeSection === "Updates" ? (
              <div className="space-y-5 pt-6">
                <p className="text-sm text-gray-500">
                  Create an update to display in the public Updates feed. Updates
                  are saved in this browser only; no backend is connected.
                </p>
                <form
                  className="w-full space-y-4 rounded-xl border border-lightest-green bg-white p-5 shadow-sm"
                  onSubmit={publishUpdate}
                >
                  <div>
                    <label
                      htmlFor="new-update-title"
                      className="mb-1 block text-sm font-medium text-darkest-green"
                    >
                      Update title (required)
                    </label>
                    <p className="mb-1 text-sm text-gray-700" id="new-update-title-help">Up to 120 characters.</p>
                    <input
                      id="new-update-title"
                      aria-describedby="new-update-title-help"
                      type="text"
                      required
                      maxLength={120}
                      value={newUpdateTitle}
                      onChange={(event) => setNewUpdateTitle(event.target.value)}
                      className="w-full rounded-lg border border-gray-500 bg-gray-50 px-3 py-2 text-base text-gray-800 md:text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="new-update-text"
                      className="mb-1 block text-sm font-medium text-darkest-green"
                    >
                      Update text (required)
                    </label>
                    <p className="mb-1 text-sm text-gray-700" id="new-update-text-help">Up to 2,000 characters. Use short paragraphs and plain language.</p>
                    <textarea
                      id="new-update-text"
                      aria-describedby="new-update-text-help"
                      rows={5}
                      required
                      maxLength={2000}
                      value={newUpdateText}
                      onChange={(event) => setNewUpdateText(event.target.value)}
                      className="w-full rounded-lg border border-gray-500 bg-gray-50 px-3 py-2 text-base text-gray-800 md:text-sm"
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
            ) : activeSection === "Users" ? (
              <UsersPanel />
            ) : (
              <div className="flex min-h-56 items-center justify-center py-8 text-center">
                <div>
                  <p className="font-medium text-gray-800">
                    {activeSection} tools will appear here
                  </p>
                  <p className="mt-2 max-w-md text-sm text-gray-600">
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