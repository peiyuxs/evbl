import { getDatabaseApiUrl } from "@/lib/databaseApi";

export async function POST(request: Request) {
    let searchCriteria: unknown;

    try {
        searchCriteria = await request.json();
    } catch {
        return Response.json(
            { detail: "The search request must contain valid JSON." },
            { status: 400 },
        );
    }

    if (!searchCriteria || typeof searchCriteria !== "object" || Array.isArray(searchCriteria)) {
        return Response.json(
            { detail: "The search criteria must be a JSON object." },
            { status: 400 },
        );
    }

    const requestUrl = new URL(request.url);
    const quantity = Math.min(
        Math.max(Number(requestUrl.searchParams.get("quantity")) || 10, 1),
        100,
    );
    const page = Math.max(Number(requestUrl.searchParams.get("page")) || 1, 1);
    const upstreamUrl = getDatabaseApiUrl("/policies/search");
    upstreamUrl.searchParams.set("quantity", String(quantity));
    upstreamUrl.searchParams.set("page", String(page));

    try {
        const upstreamResponse = await fetch(upstreamUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(searchCriteria),
            cache: "no-store",
            signal: AbortSignal.timeout(15_000),
        });

        if (upstreamResponse.status >= 500) {
            return Response.json(
                { detail: "Policy records are temporarily unavailable. Please try again later." },
                { status: upstreamResponse.status, headers: { "Cache-Control": "no-store" } },
            );
        }

        return new Response(upstreamResponse.body, {
            status: upstreamResponse.status,
            headers: {
                "Content-Type":
                    upstreamResponse.headers.get("Content-Type") ?? "application/json",
                "Cache-Control": "no-store",
            },
        });
    } catch (error) {
        console.error("Could not reach the policy search API:", error);
        return Response.json(
            { detail: "Policy records are temporarily unavailable. Please try again later." },
            { status: 502, headers: { "Cache-Control": "no-store" } },
        );
    }
}
