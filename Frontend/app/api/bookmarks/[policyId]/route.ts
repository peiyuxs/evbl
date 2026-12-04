import { getDatabaseApiUrl } from "@/lib/databaseApi";
import {
  forwardBackendResponse,
  getClerkAuthHeaders,
  unauthorizedJsonResponse,
} from "@/lib/backendProxy";
import { isValidObjectId } from "@/lib/policyId";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ policyId: string }> },
) {
  const authHeaders = await getClerkAuthHeaders();
  if (!authHeaders) {
    return unauthorizedJsonResponse("Sign in to manage bookmarks.");
  }

  const { policyId } = await context.params;
  if (!isValidObjectId(policyId)) {
    return Response.json(
      { detail: "A valid policy ID is required to remove a bookmark." },
      { status: 400 },
    );
  }

  try {
    const upstreamResponse = await fetch(
      getDatabaseApiUrl(`/bookmarks/${encodeURIComponent(policyId.trim())}`),
      {
        method: "DELETE",
        headers: authHeaders,
        cache: "no-store",
      },
    );
    return forwardBackendResponse(upstreamResponse);
  } catch (error) {
    console.error("Could not remove user bookmark:", error);
    return Response.json(
      { detail: "The bookmarks API could not be reached." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
