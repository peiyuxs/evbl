import { connection } from "next/server";
import { stateCodes } from "@/lib/policyMetadata";
import { getDatabaseApiUrl } from "@/lib/databaseApi";

const POLICIES_PER_PAGE = 100;
const validStateCodes = new Set(Object.values(stateCodes));

function getStateCode(value: unknown) {
    if (typeof value !== "string" || !value.trim()) {
        return "FEDERAL";
    }

    const normalizedValue = value.trim().toLowerCase();
    if (["us", "usa", "federal", "national"].includes(normalizedValue)) {
        return "FEDERAL";
    }

    const stateCode = normalizedValue.length === 2
        ? normalizedValue.toUpperCase()
        : stateCodes[normalizedValue];
    if (!stateCode || !validStateCodes.has(stateCode)) {
        return "";
    }

    return stateCode;
}

export async function GET() {
    await connection();

    const counts: Record<string, number> = {};
    let federalCount = 0;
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
                signal: AbortSignal.timeout(15_000),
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
                if (stateCode === "FEDERAL") {
                    federalCount += 1;
                } else if (stateCode) {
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
            { counts, federalCount, totalPolicies },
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
