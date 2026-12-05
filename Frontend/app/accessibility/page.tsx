import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Accessibility | Electric Vehicle Battery Lifecycle Index",
    description: "Read the EVBL Policy Index accessibility statement and find NJIT's accessibility feedback form.",
};

export default function AccessibilityPage() {
    return (
        <section className="mx-auto max-w-3xl space-y-4 px-4 py-12">
            <h1 className="text-3xl font-bold text-title">Accessibility</h1>
            <p>
                The Electric Vehicle Battery Lifecycle Index is designed to be accessible and ADA
                compliant, so people with disabilities can use it with a keyboard, a screen reader,
                a magnifier, or a touch screen.
            </p>
            <p>
                We aim to meet the Web Content Accessibility Guidelines (WCAG) 2.1 Level AA, the
                standard that applies to public universities under Title II of the Americans with
                Disabilities Act.
            </p>

            <h2 className="text-2xl font-semibold text-title">What we have done</h2>
            <ul className="list-disc space-y-2 pl-6">
                <li>
                    <span className="font-semibold">Keyboard access:</span> every interactive element
                    can be used without a mouse. A keyboard shortcut lets you skip past the map to
                    the rest of the page, and focus indicators show where you are as you tab.
                </li>
                <li>
                    <span className="font-semibold">Map alternatives:</span> the map does not rely on
                    color alone. The legend links to place lists with the exact number of policies,
                    and on mobile, pan buttons replace dragging.
                </li>
                <li>
                    <span className="font-semibold">Screen reader support:</span> images, including
                    the map and the logo, have descriptive alt text. Pages use semantic HTML and a
                    clear heading structure so you can move between sections easily.
                </li>
                <li>
                    <span className="font-semibold">Motion:</span> the partner and team scrolling
                    starts paused and follows your device's reduced-motion setting.
                </li>
                <li>
                    <span className="font-semibold">Readable layouts:</span> pages adjust to narrow
                    screens and zoomed text without losing content.
                </li>
                <li>
                    <span className="font-semibold">Forms and search:</span> search fields have
                    visible labels, and admin forms include clear instructions.
                </li>
                <li>
                    <span className="font-semibold">Plain language:</span> policy summaries follow
                    plain-language guidelines.
                </li>
            </ul>

            <h2 className="text-2xl font-semibold text-title">How we tested</h2>
            <p>
                We reviewed the site with the WAVE accessibility tool, which found no errors and no
                contrast errors. We also tested with the JAWS screen reader on desktop and the
                WebOutLoud app on mobile, and checked the site against common requirements for
                visual, motor, cognitive, and seizure-related disabilities.
            </p>

            <h2 className="text-2xl font-semibold text-title">Known limitations</h2>
            <p>
                Signed-in sessions for administrators are managed by our sign-in provider, so the
                site does not show its own inactivity timeout warning.
            </p>

            <h2 className="text-2xl font-semibold text-title">Having trouble?</h2>
            <p>
                If something on this site is hard to use, or you need content in another format,
                please email us. Include the page address, what you were trying to do, and the
                device or assistive technology you were using. We will work to fix it.
            </p>
            <a
                className="inline-block font-semibold text-title underline"
                href="mailto:CSLA@njit.edu?subject=EVBL%20Index%20Accessibility%20Feedback"
            >
                CSLA@njit.edu
            </a>
        </section>
    );
}
