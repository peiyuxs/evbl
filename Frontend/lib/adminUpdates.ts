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

export const SAMPLE_UPDATES: AdminUpdate[] = [
  {
    id: "DEMO-001",
    date: "2026-11-05",
    title: "Battery collection proposal referred",
    event: "Committee referral",
    description:
      "The proposal was referred to the environment committee for review.",
    status: "Introduced → In committee",
    sourceType: "Committee action notice",
  },
  {
    id: "DEMO-002",
    date: "2026-11-04",
    title: "Second-life battery text amended",
    event: "Amendment posted",
    description:
      "A revised draft adds language about testing batteries before reuse.",
    status: "In committee · amended text",
    sourceType: "Amended bill text",
  },
  {
    id: "DEMO-003",
    date: "2026-11-03",
    title: "Battery storage hearing announced",
    event: "Hearing scheduled",
    description:
      "A public hearing notice was posted for the battery storage proposal.",
    status: "In committee → Hearing scheduled",
    sourceType: "Public hearing notice",
  },
  {
    id: "DEMO-004",
    date: "2026-11-02",
    title: "Recycling proposal passes one chamber",
    event: "Chamber passage",
    description:
      "The proposal passed one legislative chamber and moves to the other.",
    status: "Floor vote → Passed one chamber",
    sourceType: "Chamber vote record",
  },
  {
    id: "DEMO-005",
    date: "2026-11-01",
    title: "Battery recovery measure signed",
    event: "Signed into law",
    description:
      "The example battery recovery measure was signed after legislative approval.",
    status: "Passed both chambers → Signed",
    sourceType: "Enactment notice",
  },
  {
    id: "DEMO-006",
    date: "2026-10-31",
    title: "Battery handling guidance revised",
    event: "Agency guidance",
    description:
      "An agency published revised guidance on handling retired EV batteries.",
    status: "Guidance updated · not a new law",
    sourceType: "Agency guidance bulletin",
  },
];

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
    return SAMPLE_UPDATES.map((update) => ({ ...update }));
  }

  const parsed: unknown = JSON.parse(value);

  if (Array.isArray(parsed)) {
    if (!parsed.every(isAdminUpdate)) {
      throw new Error("Saved admin updates have an invalid format.");
    }

    const savedIds = new Set(parsed.map((update) => update.id));
    return [
      ...parsed,
      ...SAMPLE_UPDATES.filter((update) => !savedIds.has(update.id)),
    ];
  }

  if (
    typeof parsed === "object" &&
    parsed !== null &&
    "version" in parsed &&
    parsed.version === 2 &&
    "updates" in parsed &&
    Array.isArray(parsed.updates) &&
    parsed.updates.every(isAdminUpdate)
  ) {
    return parsed.updates;
  }

  throw new Error("Saved admin updates have an invalid format.");
}

type AdminUpdatesSnapshot = {
  updates: AdminUpdate[];
  error: boolean;
};

const emptySnapshot: AdminUpdatesSnapshot = {
  updates: SAMPLE_UPDATES,
  error: false,
};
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
  const storedValue = JSON.stringify({ version: 2, updates });
  window.localStorage.setItem(ADMIN_UPDATES_STORAGE_KEY, storedValue);
  cachedStorageValue = storedValue;
  hasReadStorage = true;
  cachedSnapshot = { updates, error: false };
  window.dispatchEvent(new Event(ADMIN_UPDATES_CHANGED_EVENT));
}
