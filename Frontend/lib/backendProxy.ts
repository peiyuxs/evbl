import { auth } from "@clerk/nextjs/server";
import { getDatabaseApiUrl } from "@/lib/databaseApi";

export async function getClerkAuthHeaders(): Promise<Record<string, string> | null> {
  const { userId, getToken } = await auth();
  if (!userId) {
    return null;
  }

  const token = await getToken();
  if (!token) {
    return null;
  }

  return { Authorization: `Bearer ${token}` };
}

export function unauthorizedJsonResponse(
  detail = "Authentication is required.",
) {
  return Response.json(
    { detail },
    { status: 401, headers: { "Cache-Control": "no-store" } },
  );
}

export async function forwardBackendResponse(upstreamResponse: Response) {
  if (upstreamResponse.status === 204) {
    return new Response(null, {
      status: 204,
      headers: { "Cache-Control": "no-store" },
    });
  }

  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    headers: {
      "Content-Type":
        upstreamResponse.headers.get("Content-Type") ?? "application/json",
      "Cache-Control": "no-store",
    },
  });
}

export async function verifyBackendAdmin(
  authHeaders: Record<string, string>,
): Promise<Response | null> {
  const adminCheck = await fetch(getDatabaseApiUrl("/admin"), {
    method: "GET",
    headers: authHeaders,
    cache: "no-store",
  });

  if (!adminCheck.ok) {
    return forwardBackendResponse(adminCheck);
  }

  return null;
}
