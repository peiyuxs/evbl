import { connection } from 'next/server';

export const instant = false;

const LATEST_LEGISLATION_URL =
    "https://electric-vehicle-battery-lifecycle.onrender.com/policies/sorted_by_last_action_date";

export async function GET() {
    await connection();
    try {
        const upstreamResponse = await fetch(LATEST_LEGISLATION_URL, {
            cache: "no-store",
        });

        return new Response(upstreamResponse.body, {
            status: upstreamResponse.status,
            headers: {
                "Content-Type":
                    upstreamResponse.headers.get("Content-Type") ?? "application/json",
                "Cache-Control": "no-store",
            },
        });
    } catch (error) {
        console.error("Could not reach the legislation API:", error);
        return Response.json(
            { detail: "The legislation API could not be reached." },
            { status: 502, headers: { "Cache-Control": "no-store" } },
        );
    }
}
