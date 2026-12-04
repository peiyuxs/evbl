import { getDatabaseApiUrl } from "@/lib/databaseApi";
import {
  forwardBackendResponse,
  getClerkAuthHeaders,
  unauthorizedJsonResponse,
} from "@/lib/backendProxy";

export async function POST(
  request: Request,
  context: { params: Promise<{ userId: string }> },
) {
  const authHeaders = await getClerkAuthHeaders();
  if (!authHeaders) {
    return unauthorizedJsonResponse(
      "Sign in with an admin account to update user permissions.",
    );
  }

  const { userId } = await context.params;
  if (!userId || !userId.trim()) {
    return Response.json(
      { detail: "A user ID is required." },
      { status: 400 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { detail: "The permission update must contain valid JSON." },
      { status: 400 },
    );
  }

  const permissionLevel =
    typeof body === "object" && body !== null && "permission_level" in body
      ? body.permission_level
      : null;

  if (
    typeof permissionLevel !== "number" ||
    !Number.isInteger(permissionLevel) ||
    permissionLevel < 0 ||
    permissionLevel > 3
  ) {
    return Response.json(
      { detail: "Provide an integer permission_level between 0 and 3." },
      { status: 400 },
    );
  }

  try {
    const upstreamResponse = await fetch(
      getDatabaseApiUrl(
        `/admin/change_permissions/${encodeURIComponent(userId.trim())}/${permissionLevel}`,
      ),
      {
        method: "GET",
        headers: authHeaders,
        cache: "no-store",
      },
    );

    return forwardBackendResponse(upstreamResponse);
  } catch (error) {
    console.error("Could not change user permissions:", error);
    return Response.json(
      { detail: "The admin permissions API could not be reached." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
