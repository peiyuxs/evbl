import { useSyncExternalStore } from "react";

export const ADMIN_UPDATES_STORAGE_KEY = "evbl-admin-updates";
const ADMIN_UPDATES_CHANGED_EVENT = "evbl-admin-updates-changed";

export type AdminUpdate = {
  id: string;
  date: string;
  title: string;
  event: string;
  description: string;
  status: string;
  sourceType: string;
};

function isAdminUpdate(value: unknown): value is AdminUpdate {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "date" in value &&
    typeof value.date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value.date) &&
    "title" in value &&
    typeof value.title === "string" &&
    "event" in value &&
    typeof value.event === "string" &&
    "description" in value &&
    typeof value.description === "string" &&
    "status" in value &&
    typeof value.status === "string" &&
    "sourceType" in value &&
    typeof value.sourceType === "string"
  );
}

export function parseAdminUpdates(value: string | null): AdminUpdate[] {
  if (!value) {
    return [];
  }

  const parsed: unknown = JSON.parse(value);

  if (!Array.isArray(parsed) || !parsed.every(isAdminUpdate)) {
    throw new Error("Saved admin updates have an invalid format.");
  }

  return parsed;
}

type AdminUpdatesSnapshot = {
  updates: AdminUpdate[];
  error: boolean;
};

const emptySnapshot: AdminUpdatesSnapshot = { updates: [], error: false };
let cachedStorageValue: string | null | undefined;
let hasReadStorage = false;
let cachedSnapshot = emptySnapshot;

function getAdminUpdatesSnapshot(): AdminUpdatesSnapshot {
  try {
    const storedValue = window.localStorage.getItem(ADMIN_UPDATES_STORAGE_KEY);

    if (hasReadStorage && storedValue === cachedStorageValue) {
      return cachedSnapshot;
    }

    cachedStorageValue = storedValue;
    hasReadStorage = true;

    try {
      cachedSnapshot = {
        updates: parseAdminUpdates(storedValue),
        error: false,
      };
    } catch {
      cachedSnapshot = { updates: [], error: true };
    }
  } catch {
    hasReadStorage = false;
    if (!cachedSnapshot.error) {
      cachedSnapshot = { updates: [], error: true };
    }
  }

  return cachedSnapshot;
}

function getServerSnapshot(): AdminUpdatesSnapshot {
  return emptySnapshot;
}

function subscribeToAdminUpdates(onStoreChange: () => void) {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === ADMIN_UPDATES_STORAGE_KEY || event.key === null) {
      onStoreChange();
    }
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener(ADMIN_UPDATES_CHANGED_EVENT, onStoreChange);

  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(ADMIN_UPDATES_CHANGED_EVENT, onStoreChange);
  };
}

export function useAdminUpdates(): AdminUpdatesSnapshot {
  return useSyncExternalStore(
    subscribeToAdminUpdates,
    getAdminUpdatesSnapshot,
    getServerSnapshot,
  );
}

export function saveAdminUpdates(updates: AdminUpdate[]): void {
  const storedValue = JSON.stringify(updates);
  window.localStorage.setItem(ADMIN_UPDATES_STORAGE_KEY, storedValue);
  cachedStorageValue = storedValue;
  hasReadStorage = true;
  cachedSnapshot = { updates, error: false };
  window.dispatchEvent(new Event(ADMIN_UPDATES_CHANGED_EVENT));
}
