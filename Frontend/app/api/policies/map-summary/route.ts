import { stateCodes } from "@/lib/policyMetadata";
import { getDatabaseApiUrl } from "@/lib/databaseApi";

const POLICIES_PER_PAGE = 100;

function getStateCode(value: unknown) {
    if (typeof value !== "string") {
        return "";
    }

    const normalizedValue = value.trim().toLowerCase();
    if (normalizedValue.length === 2) {
        return normalizedValue.toUpperCase();
    }

    return stateCodes[normalizedValue] ?? "";
}

export async function GET() {
    const counts: Record<string, number> = {};
    let totalPolicies = 0;
    let page = 1;

    try {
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
                return Response.json(
                    { detail: "Could not load policy counts from the database." },
                    { status: response.status },
                );
            }

            const policies: unknown = await response.json();
            if (!Array.isArray(policies)) {
                return Response.json(
                    { detail: "The policy search API returned an unexpected response." },
                    { status: 502 },
                );
            }

            for (const policy of policies) {
                const stateCode = getStateCode(policy?.jurisdiction?.state);
                if (stateCode) {
                    counts[stateCode] = (counts[stateCode] ?? 0) + 1;
                }
            }

            totalPolicies += policies.length;
            if (policies.length < POLICIES_PER_PAGE) {
                break;
            }
            page += 1;
        }

        return Response.json(
            { counts, totalPolicies },
            { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } },
        );
    } catch (error) {
        console.error("Could not load policy counts for the map:", error);
        return Response.json(
            { detail: "The policy database could not be reached." },
            { status: 502, headers: { "Cache-Control": "no-store" } },
        );
    }
}
