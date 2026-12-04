"use client";

import { useCallback, useEffect, useState } from "react";
import { extractApiErrorMessage, readApiPayload } from "@/lib/policyId";

export type AdminUserRecord = {
  user_id: string;
  email: string | null;
  auth_level: number;
};

const ROLE_LABELS: Record<number, string> = {
  0: "0 - User",
  1: "1 - Moderator",
  2: "2 - Admin",
  3: "3 - Developer",
};

export function UsersPanel() {
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [draftLevels, setDraftLevels] = useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const fetchUsersData = useCallback(async (signal?: AbortSignal) => {
    const response = await fetch("/api/admin/users", {
      method: "GET",
      cache: "no-store",
      signal,
    });
    const payload = await readApiPayload(response);

    if (!response.ok) {
      throw new Error(
        extractApiErrorMessage(
          payload,
          `Could not load users (status ${response.status}).`,
        ),
      );
    }

    const list =
      typeof payload === "object" &&
      payload !== null &&
      "users" in payload &&
      Array.isArray(payload.users)
        ? (payload.users as AdminUserRecord[])
        : null;

    if (!list) {
      throw new Error("The users API returned an unexpected response.");
    }

    const nextDrafts: Record<string, number> = {};
    for (const user of list) {
      nextDrafts[user.user_id] = Number(user.auth_level ?? 0);
    }
    return { list, nextDrafts };
  }, []);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");

    try {
      const { list, nextDrafts } = await fetchUsersData();
      setUsers(list);
      setDraftLevels(nextDrafts);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not load users.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [fetchUsersData]);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    async function loadInitialUsers() {
      try {
        const { list, nextDrafts } = await fetchUsersData(controller.signal);
        if (isActive) {
          setUsers(list);
          setDraftLevels(nextDrafts);
          setErrorMessage("");
        }
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }
        if (isActive) {
          setErrorMessage(
            error instanceof Error ? error.message : "Could not load users.",
          );
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    void loadInitialUsers();
    return () => {
      isActive = false;
      controller.abort();
    };
  }, [fetchUsersData]);

  async function savePermissions(userId: string) {
    const targetLevel = draftLevels[userId] ?? 0;
    setUpdatingUserId(userId);
    setStatusMessage("");
    setErrorMessage("");

    try {
      const response = await fetch(
        `/api/admin/users/${encodeURIComponent(userId)}/permissions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ permission_level: targetLevel }),
          cache: "no-store",
        },
      );
      const payload = await readApiPayload(response);

      if (!response.ok) {
        throw new Error(
          extractApiErrorMessage(
            payload,
            `Permission update failed (status ${response.status}).`,
          ),
        );
      }

      setUsers((currentUsers) =>
        currentUsers.map((user) =>
          user.user_id === userId ? { ...user, auth_level: targetLevel } : user,
        ),
      );
      setStatusMessage(
        extractApiErrorMessage(
          payload,
          `Updated permissions for ${userId} to level ${targetLevel}.`,
        ),
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Could not update user permissions.",
      );
    } finally {
      setUpdatingUserId(null);
    }
  }

  return (
    <div className="space-y-4 pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-500">
          Review Clerk user accounts and manage permission levels.
        </p>
        <button
          className="button-light text-sm disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isLoading}
          onClick={() => void loadUsers()}
          type="button"
        >
          {isLoading ? "Refreshing..." : "Refresh users"}
        </button>
      </div>

      {errorMessage && (
        <p className="text-sm text-red-700" role="alert">
          {errorMessage}
        </p>
      )}
      {statusMessage && (
        <p className="text-sm text-darker-green" role="status">
          {statusMessage}
        </p>
      )}

      {isLoading ? (
        <p className="py-6 text-sm text-gray-500" role="status">
          Loading users...
        </p>
      ) : users.length === 0 ? (
        <p className="rounded-xl border border-lightest-green bg-white px-4 py-8 text-center text-sm text-gray-500">
          No users found.
        </p>
      ) : (
        <ul className="space-y-3">
          {users.map((user) => {
            const selectedLevel =
              draftLevels[user.user_id] ?? Number(user.auth_level ?? 0);
            const isUpdating = updatingUserId === user.user_id;

            return (
              <li
                key={user.user_id}
                className="flex flex-col gap-3 rounded-xl border border-lightest-green bg-gray-50 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-darkest-green">
                    {user.email ?? "No email address"}
                  </p>
                  <p className="truncate text-xs text-gray-600">
                    {user.user_id} · Current:{" "}
                    {ROLE_LABELS[user.auth_level] ?? `Level ${user.auth_level}`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-sm">
                    <span className="sr-only">
                      Permission level for {user.email ?? user.user_id}
                    </span>
                    <select
                      value={selectedLevel}
                      disabled={isUpdating}
                      onChange={(event) =>
                        setDraftLevels((current) => ({
                          ...current,
                          [user.user_id]: Number(event.target.value),
                        }))
                      }
                      className="rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm text-gray-800"
                    >
                      {Object.entries(ROLE_LABELS).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() => void savePermissions(user.user_id)}
                    className="button-dark text-sm disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isUpdating ? "Saving..." : "Save permissions"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
