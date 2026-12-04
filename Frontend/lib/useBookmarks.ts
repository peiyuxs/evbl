"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useClerk, useUser } from "@clerk/nextjs";
import {
  extractApiErrorMessage,
  isValidObjectId,
  readApiPayload,
} from "@/lib/policyId";

type BookmarksSnapshot = {
  bookmarkedIds: string[];
  isLoading: boolean;
  error: string;
};

const emptySnapshot: BookmarksSnapshot = {
  bookmarkedIds: [],
  isLoading: false,
  error: "",
};

let currentSnapshot: BookmarksSnapshot = emptySnapshot;
let loadedUserId: string | null = null;
let inFlightUserId: string | null = null;
const inFlightToggles = new Set<string>();
const listeners = new Set<() => void>();

function updateSnapshot(next: Partial<BookmarksSnapshot>) {
  currentSnapshot = { ...currentSnapshot, ...next };
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return currentSnapshot;
}

function getServerSnapshot() {
  return emptySnapshot;
}

async function fetchBookmarksForUser(userId: string) {
  inFlightUserId = userId;
  updateSnapshot({ isLoading: true, error: "" });

  try {
    const response = await fetch("/api/bookmarks", {
      method: "GET",
      cache: "no-store",
    });
    const payload = await readApiPayload(response);

    if (!response.ok) {
      throw new Error(
        extractApiErrorMessage(
          payload,
          `Could not load bookmarks (status ${response.status}).`,
        ),
      );
    }

    if (!Array.isArray(payload)) {
      throw new Error("The bookmarks response was not a list.");
    }

    if (inFlightUserId === userId) {
      loadedUserId = userId;
      const fetchedIds = payload.filter(
        (item): item is string => typeof item === "string",
      );
      const mergedIds =
        inFlightToggles.size === 0
          ? fetchedIds
          : [
              ...fetchedIds.filter((id) => !inFlightToggles.has(id)),
              ...currentSnapshot.bookmarkedIds.filter((id) =>
                inFlightToggles.has(id),
              ),
            ];
      updateSnapshot({
        bookmarkedIds: mergedIds,
        isLoading: false,
        error: "",
      });
    }
  } catch (error) {
    if (inFlightUserId === userId) {
      loadedUserId = userId;
      updateSnapshot({
        isLoading: false,
        error:
          error instanceof Error
            ? error.message
            : "Could not load saved bookmarks.",
      });
    }
  } finally {
    if (inFlightUserId === userId) {
      inFlightUserId = null;
    }
  }
}

function resetBookmarksStore() {
  loadedUserId = null;
  inFlightUserId = null;
  inFlightToggles.clear();
  if (
    currentSnapshot.bookmarkedIds.length > 0 ||
    currentSnapshot.isLoading ||
    currentSnapshot.error
  ) {
    currentSnapshot = emptySnapshot;
    for (const listener of listeners) {
      listener();
    }
  }
}

export function useBookmarks() {
  const { isLoaded, isSignedIn, user } = useUser();
  const clerk = useClerk();
  const snapshot = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  const activeUserId = isLoaded && isSignedIn && user?.id ? user.id : null;

  useEffect(() => {
    if (!isLoaded) {
      return;
    }

    if (!activeUserId) {
      resetBookmarksStore();
      return;
    }

    if (loadedUserId !== activeUserId && inFlightUserId !== activeUserId) {
      void fetchBookmarksForUser(activeUserId);
    }
  }, [activeUserId, isLoaded]);

  async function toggleBookmark(targetId: string) {
    const normalizedId = targetId.trim();
    if (!normalizedId) {
      return;
    }

    if (!isValidObjectId(normalizedId)) {
      const nextIds = currentSnapshot.bookmarkedIds.includes(normalizedId)
        ? currentSnapshot.bookmarkedIds.filter((id) => id !== normalizedId)
        : [...currentSnapshot.bookmarkedIds, normalizedId];
      updateSnapshot({ bookmarkedIds: nextIds, error: "" });
      return;
    }

    if (!isLoaded) {
      return;
    }

    if (!activeUserId) {
      updateSnapshot({ error: "Sign in to save bookmarks." });
      clerk.openSignIn();
      return;
    }

    if (inFlightToggles.has(normalizedId)) {
      return;
    }

    inFlightToggles.add(normalizedId);
    const wasBookmarked = currentSnapshot.bookmarkedIds.includes(normalizedId);
    const optimisticIds = wasBookmarked
      ? currentSnapshot.bookmarkedIds.filter((id) => id !== normalizedId)
      : [...currentSnapshot.bookmarkedIds, normalizedId];

    updateSnapshot({ bookmarkedIds: optimisticIds, error: "" });

    try {
      const response = wasBookmarked
        ? await fetch(`/api/bookmarks/${encodeURIComponent(normalizedId)}`, {
            method: "DELETE",
            cache: "no-store",
          })
        : await fetch("/api/bookmarks", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ policy_id: normalizedId }),
            cache: "no-store",
          });

      if (!response.ok) {
        const payload = await readApiPayload(response);
        throw new Error(
          extractApiErrorMessage(
            payload,
            `Could not update bookmark (status ${response.status}).`,
          ),
        );
      }

      if (loadedUserId === activeUserId && wasBookmarked) {
        updateSnapshot({
          bookmarkedIds: currentSnapshot.bookmarkedIds.filter(
            (id) => id !== normalizedId,
          ),
        });
      }
    } catch (error) {
      if (loadedUserId === activeUserId) {
        const revertedIds = wasBookmarked
          ? currentSnapshot.bookmarkedIds.includes(normalizedId)
            ? currentSnapshot.bookmarkedIds
            : [...currentSnapshot.bookmarkedIds, normalizedId]
          : currentSnapshot.bookmarkedIds.filter((id) => id !== normalizedId);
        updateSnapshot({
          bookmarkedIds: revertedIds,
          error:
            error instanceof Error
              ? error.message
              : "Could not update bookmark.",
        });
      }
    } finally {
      inFlightToggles.delete(normalizedId);
    }
  }

  return {
    bookmarkedIds: snapshot.bookmarkedIds,
    isLoadingBookmarks: snapshot.isLoading,
    bookmarkError: snapshot.error,
    toggleBookmark,
  };
}
