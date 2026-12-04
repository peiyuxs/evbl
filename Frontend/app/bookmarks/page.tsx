import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { SignInButton } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { PolicyCard, type PolicyCardData } from "@/components/policyCard";

export const metadata: Metadata = {
    title: "Bookmarks | Electric Vehicle Battery Lifecycle Index",
};

async function removeBookmark(policyId: string) {
    "use server";

    const { getToken } = await auth();
    const token = await getToken();

    await fetch(`${process.env.DATABASE_API_URL}/bookmarks/${policyId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
    });

    revalidatePath("/bookmarks");
}

async function loadBookmarks(): Promise<PolicyCardData[] | null> {
    try {
        const { getToken } = await auth();
        const token = await getToken();
        const response = await fetch(`${process.env.DATABASE_API_URL}/bookmarks/policies`, {
            cache: "no-store",
            headers: { Authorization: `Bearer ${token}` },
        });

        if (!response.ok) {
            return null;
        }

        return await response.json();
    } catch {
        return null;
    }
}

export default async function BookmarksPage() {
    const { userId } = await auth();
    const policies = userId ? await loadBookmarks() : [];

    return (
        <section className="mx-auto max-w-3xl space-y-4 px-4 py-12">
            <h1 className="font-bold text-title">Bookmarks</h1>

            {!userId ? (
                <>
                    <p>Sign in to see the policies you have bookmarked.</p>
                    <SignInButton mode="modal">
                        <button className="button-dark" type="button">
                            Sign in
                        </button>
                    </SignInButton>
                </>
            ) : policies === null ? (
                <p role="alert">We could not load your bookmarks. Please try again later.</p>
            ) : policies.length === 0 ? (
                <p>
                    You have no bookmarks yet. Use the bookmark button on any policy in{" "}
                    <a className="font-semibold text-title underline" href="/search">
                        Search Policies
                    </a>{" "}
                    to save it here.
                </p>
            ) : (
                <>
                    <p className="text-sm">
                        {policies.length} bookmarked {policies.length === 1 ? "policy" : "policies"}
                    </p>
                    <ul className="space-y-4">
                        {policies.map((policy) => (
                            <li key={policy.policy_id ?? policy.title}>
                                <PolicyCard
                                    isBookmarked
                                    onBookmark={policy.policy_id ? removeBookmark.bind(null, policy.policy_id) : undefined}
                                    policy={policy}
                                />
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </section>
    );
}
