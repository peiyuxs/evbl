import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { SignInButton } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { BookmarksList } from "./BookmarksList";
import type { PolicyCardData } from "@/components/policyCard";
import { getDatabaseApiUrl } from "@/lib/databaseApi";

export const instant = false;

export const metadata: Metadata = {
    title: "Bookmarks | Electric Vehicle Battery Lifecycle Index",
};

async function removeBookmark(policyId: string) {
    "use server";

    const { getToken } = await auth();
    const token = await getToken();

    await fetch(getDatabaseApiUrl(`/bookmarks/${policyId}`), {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
    });

    revalidatePath("/bookmarks");
}

async function loadBookmarks(): Promise<PolicyCardData[] | null> {
    try {
        const { getToken } = await auth();
        const token = await getToken();
        const response = await fetch(getDatabaseApiUrl("/bookmarks/policies"), {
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
        <section className="flex flex-col gap-4 p-4 py-12 md:p-12">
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
                <BookmarksList policies={policies} removeBookmark={removeBookmark} />
            )}
        </section>
    );
}
