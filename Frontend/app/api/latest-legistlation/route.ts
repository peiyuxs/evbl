import { connection } from "next/server";
import { getDatabaseApiUrl } from "@/lib/databaseApi";

export const instant = false;

const FALLBACK_PAGE_SIZE = 100;
const LATEST_LIMIT = 10;

type PolicyRecord = {
  last_action_date?: unknown;
};

async function loadLatestViaSearchFallback(): Promise<Response | null> {
  const allPolicies: PolicyRecord[] = [];
  let page = 1;

  while (true) {
    const searchUrl = getDatabaseApiUrl("/policies/search");
    searchUrl.searchParams.set("quantity", String(FALLBACK_PAGE_SIZE));
    searchUrl.searchParams.set("page", String(page));

    const response = await fetch(searchUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      return null;
    }

    const batch: unknown = await response.json();
    if (!Array.isArray(batch)) {
      return null;
    }

    allPolicies.push(...(batch as PolicyRecord[]));
    if (batch.length < FALLBACK_PAGE_SIZE) {
      break;
    }
    page += 1;
  }

  allPolicies.sort((first, second) => {
    const firstDate =
      typeof first.last_action_date === "string" ? first.last_action_date : "";
    const secondDate =
      typeof second.last_action_date === "string" ? second.last_action_date : "";
    return secondDate.localeCompare(firstDate);
  });

  return Response.json(allPolicies.slice(0, LATEST_LIMIT), {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET() {
  await connection();
  try {
    const upstreamResponse = await fetch(
      getDatabaseApiUrl("/policies/sorted_by_last_action_date"),
      {
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      },
    );

    if (!upstreamResponse.ok && upstreamResponse.status >= 500) {
      const fallbackResponse = await loadLatestViaSearchFallback();
      if (fallbackResponse) {
        return fallbackResponse;
      }
    }

    return new Response(upstreamResponse.body, {
      status: upstreamResponse.status,
      headers: {
        "Content-Type":
          upstreamResponse.headers.get("Content-Type") ?? "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Could not reach the legislation API:", error);
    return Response.json(
      { detail: "The legislation API could not be reached." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
