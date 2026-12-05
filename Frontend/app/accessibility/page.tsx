import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Accessibility | Electric Vehicle Battery Lifecycle Index",
    description: "Read the EVBL Policy Index accessibility statement and find NJIT's accessibility feedback form.",
};

export default function AccessibilityPage() {
    return (
        <section className="mx-auto max-w-3xl space-y-4 px-4 py-12">
            <h1 className="font-bold text-title">Accessibility</h1>
            <p>We aim to make the Electric Vehicle Battery Lifecycle Index usable by people with disabilities.</p>
            <h2 className="text-2xl font-semibold text-title">Report an accessibility barrier</h2>
            <p>
                If you have trouble using this site or need content in another format, contact NJIT University Web Services.
                Include the page address and what you were trying to do.
            </p>
            <a className="inline-block font-semibold text-title underline" href="https://www.njit.edu/web-accessibility">
                NJIT web accessibility feedback form
            </a>
        </section>
    );
}
