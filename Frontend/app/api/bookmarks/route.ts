import { connection } from "next/server";
import { getDatabaseApiUrl } from "@/lib/databaseApi";
import {
  forwardBackendResponse,
  getClerkAuthHeaders,
  unauthorizedJsonResponse,
} from "@/lib/backendProxy";
import { isValidObjectId } from "@/lib/policyId";

export async function GET() {
  await connection();

  const authHeaders = await getClerkAuthHeaders();
  if (!authHeaders) {
    return unauthorizedJsonResponse("Sign in to view your bookmarks.");
  }

  try {
    const upstreamResponse = await fetch(getDatabaseApiUrl("/bookmarks"), {
      method: "GET",
      headers: authHeaders,
      cache: "no-store",
    });
    return forwardBackendResponse(upstreamResponse);
  } catch (error) {
    console.error("Could not load user bookmarks:", error);
    return Response.json(
      { detail: "The bookmarks API could not be reached." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function POST(request: Request) {
  const authHeaders = await getClerkAuthHeaders();
  if (!authHeaders) {
    return unauthorizedJsonResponse("Sign in to save bookmarks.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { detail: "The bookmark request must contain valid JSON." },
      { status: 400 },
    );
  }

  const policyId =
    typeof body === "object" && body !== null && "policy_id" in body
      ? body.policy_id
      : null;
  if (!isValidObjectId(policyId)) {
    return Response.json(
      { detail: "A valid policy_id is required to add a bookmark." },
      { status: 400 },
    );
  }

  try {
    const upstreamResponse = await fetch(getDatabaseApiUrl("/bookmarks"), {
      method: "POST",
      headers: {
        ...authHeaders,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ policy_id: policyId.trim() }),
      cache: "no-store",
    });
    return forwardBackendResponse(upstreamResponse);
  } catch (error) {
    console.error("Could not save user bookmark:", error);
    return Response.json(
      { detail: "The bookmarks API could not be reached." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
