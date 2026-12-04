import { connection } from "next/server";
import { getDatabaseApiUrl } from "@/lib/databaseApi";
import {
  forwardBackendResponse,
  getClerkAuthHeaders,
  unauthorizedJsonResponse,
  verifyBackendAdmin,
} from "@/lib/backendProxy";

const POLICIES_PER_PAGE = 100;
const ALLOWED_POLICY_KEYS = new Set([
  "doc_type",
  "title",
  "description",
  "status",
  "last_action_date",
  "effective_date",
  "enacted_date",
  "jurisdiction",
  "identifiers",
  "source",
  "data",
  "approved",
]);

function sanitizePolicyPayload(body: Record<string, unknown>) {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    if (ALLOWED_POLICY_KEYS.has(key)) {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

export async function GET() {
  await connection();

  const authHeaders = await getClerkAuthHeaders();
  if (!authHeaders) {
    return unauthorizedJsonResponse("Sign in with an admin account to view policies.");
  }

  try {
    const adminError = await verifyBackendAdmin(authHeaders);
    if (adminError) {
      return adminError;
    }

    const allPolicies: unknown[] = [];
    let page = 1;

    while (true) {
      const searchUrl = getDatabaseApiUrl("/policies/search");
      searchUrl.searchParams.set("quantity", String(POLICIES_PER_PAGE));
      searchUrl.searchParams.set("page", String(page));

      const response = await fetch(searchUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
        cache: "no-store",
      });

      if (!response.ok) {
        return forwardBackendResponse(response);
      }

      const batch: unknown = await response.json();
      if (!Array.isArray(batch)) {
        return Response.json(
          { detail: "The policy API returned an unexpected response." },
          { status: 502, headers: { "Cache-Control": "no-store" } },
        );
      }

      allPolicies.push(...batch);
      if (batch.length < POLICIES_PER_PAGE) {
        break;
      }
      page += 1;
    }

    return Response.json(allPolicies, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Could not load admin policies:", error);
    return Response.json(
      { detail: "The policy API could not be reached." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function POST(request: Request) {
  const authHeaders = await getClerkAuthHeaders();
  if (!authHeaders) {
    return unauthorizedJsonResponse("Sign in with an admin account to create policies.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { detail: "The policy payload must be valid JSON." },
      { status: 400 },
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json(
      { detail: "The policy payload must be a JSON object." },
      { status: 400 },
    );
  }

  try {
    const adminError = await verifyBackendAdmin(authHeaders);
    if (adminError) {
      return adminError;
    }

    const upstreamResponse = await fetch(getDatabaseApiUrl("/policies"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(sanitizePolicyPayload(body as Record<string, unknown>)),
      cache: "no-store",
    });

    return forwardBackendResponse(upstreamResponse);
  } catch (error) {
    console.error("Could not create policy:", error);
    return Response.json(
      { detail: "The policy API could not be reached." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
