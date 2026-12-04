import { getDatabaseApiUrl } from "@/lib/databaseApi";
import {
  forwardBackendResponse,
  getClerkAuthHeaders,
  unauthorizedJsonResponse,
  verifyBackendAdmin,
} from "@/lib/backendProxy";
import { isValidObjectId } from "@/lib/policyId";

export async function POST(
  _request: Request,
  context: { params: Promise<{ policyId: string }> },
) {
  const authHeaders = await getClerkAuthHeaders();
  if (!authHeaders) {
    return unauthorizedJsonResponse("Sign in with an admin account to approve policies.");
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
      getDatabaseApiUrl(
        `/policies/approve/${encodeURIComponent(policyId.trim())}`,
      ),
      {
        method: "GET",
        cache: "no-store",
      },
    );

    return forwardBackendResponse(upstreamResponse);
  } catch (error) {
    console.error("Could not approve policy:", error);
    return Response.json(
      { detail: "The policy API could not be reached." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
