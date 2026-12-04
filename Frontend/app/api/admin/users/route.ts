import { connection } from "next/server";
import { getDatabaseApiUrl } from "@/lib/databaseApi";
import {
  forwardBackendResponse,
  getClerkAuthHeaders,
  unauthorizedJsonResponse,
} from "@/lib/backendProxy";

export async function GET() {
  await connection();

  const authHeaders = await getClerkAuthHeaders();
  if (!authHeaders) {
    return unauthorizedJsonResponse("Sign in with an admin account to view users.");
  }

  try {
    const upstreamResponse = await fetch(getDatabaseApiUrl("/admin/get_users"), {
      method: "GET",
      headers: authHeaders,
      cache: "no-store",
    });

    return forwardBackendResponse(upstreamResponse);
  } catch (error) {
    console.error("Could not retrieve admin user list:", error);
    return Response.json(
      { detail: "The admin users API could not be reached." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
