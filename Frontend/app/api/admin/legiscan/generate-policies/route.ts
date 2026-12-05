import { getDatabaseApiUrl } from "@/lib/databaseApi";
import {
  forwardBackendResponse,
  getClerkAuthHeaders,
  unauthorizedJsonResponse,
} from "@/lib/backendProxy";

type GeneratePoliciesRequest = {
  state: "NJ" | "CA";
  query: string;
};

function isGeneratePoliciesRequest(
  value: unknown,
): value is GeneratePoliciesRequest {
  return (
    typeof value === "object" &&
    value !== null &&
    "state" in value &&
    (value.state === "NJ" || value.state === "CA") &&
    "query" in value &&
    typeof value.query === "string" &&
    value.query.trim().length > 0
  );
}

export async function POST(request: Request) {
  const authHeaders = await getClerkAuthHeaders();
  if (!authHeaders) {
    return unauthorizedJsonResponse("Sign in with an admin account to fetch policies.");
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { detail: "The request must contain valid JSON." },
      { status: 400 },
    );
  }

  if (!isGeneratePoliciesRequest(body)) {
    return Response.json(
      { detail: "Provide a state of NJ or CA and a non-empty query." },
      { status: 400 },
    );
  }

  try {
    const upstreamResponse = await fetch(
      getDatabaseApiUrl("/admin/legiscan/generate_policies/"),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          state: body.state,
          query: body.query.trim(),
        }),
        cache: "no-store",
      },
    );

    return forwardBackendResponse(upstreamResponse);
  } catch (error) {
    console.error("Could not reach the LegiScan policy API:", error);
    return Response.json(
      { detail: "The LegiScan policy API could not be reached." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
