import { getDatabaseApiUrl } from "@/lib/databaseApi";
import {
  forwardBackendResponse,
  getClerkAuthHeaders,
  unauthorizedJsonResponse,
  verifyBackendAdmin,
} from "@/lib/backendProxy";
import { isValidObjectId } from "@/lib/policyId";

const ALLOWED_UPDATE_KEYS = new Set([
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

function sanitizeUpdatePayload(body: Record<string, unknown>) {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    if (ALLOWED_UPDATE_KEYS.has(key)) {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ policyId: string }> },
) {
  const authHeaders = await getClerkAuthHeaders();
  if (!authHeaders) {
    return unauthorizedJsonResponse("Sign in with an admin account to update policies.");
  }

  const { policyId } = await context.params;
  if (!isValidObjectId(policyId)) {
    return Response.json(
      { detail: "A valid policy ID is required." },
      { status: 400 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { detail: "The policy update must contain valid JSON." },
      { status: 400 },
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json(
      { detail: "The policy update must be a JSON object." },
      { status: 400 },
    );
  }

  const updatePayload = sanitizeUpdatePayload(body as Record<string, unknown>);
  if (Object.keys(updatePayload).length === 0) {
    return Response.json(
      { detail: "Provide at least one policy field to update." },
      { status: 400 },
    );
  }

  try {
    const adminError = await verifyBackendAdmin(authHeaders);
    if (adminError) {
      return adminError;
    }

    const upstreamResponse = await fetch(
      getDatabaseApiUrl(`/policies/${encodeURIComponent(policyId.trim())}`),
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatePayload),
        cache: "no-store",
      },
    );

    return forwardBackendResponse(upstreamResponse);
  } catch (error) {
    console.error("Could not update policy:", error);
    return Response.json(
      { detail: "The policy API could not be reached." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ policyId: string }> },
) {
  const authHeaders = await getClerkAuthHeaders();
  if (!authHeaders) {
    return unauthorizedJsonResponse("Sign in with an admin account to delete policies.");
  }

  const { policyId } = await context.params;
  if (!isValidObjectId(policyId)) {
    return Response.json(
      { detail: "A valid policy ID is required." },
      { status: 400 },
    );
  }

  try {
    const adminError = await verifyBackendAdmin(authHeaders);
    if (adminError) {
      return adminError;
    }

    const upstreamResponse = await fetch(
      getDatabaseApiUrl(`/policies/${encodeURIComponent(policyId.trim())}`),
      {
        method: "DELETE",
        cache: "no-store",
      },
    );

    return forwardBackendResponse(upstreamResponse);
  } catch (error) {
    console.error("Could not delete policy:", error);
    return Response.json(
      { detail: "The policy API could not be reached." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
