import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Privacy Policy | Electric Vehicle Battery Lifecycle Index",
    description: "Learn how the EVBL Policy Index handles sign-in, bookmarks, cookies, and information submitted through the site.",
};

export default function PrivacyPage() {
    return (
        <section aria-labelledby="privacy-heading" className="mx-auto max-w-3xl space-y-4 px-4 py-12">
            <h1 className="font-bold text-title" id="privacy-heading">Privacy Policy</h1>
            <p className="text-sm text-gray-600">Draft for review by NJIT counsel. Last updated: December 4, 2026.</p>

            <p>
                The Electric Vehicle Battery Lifecycle Policy Index is a project of the New Jersey Institute of Technology
                (NJIT). This draft describes information handled by the site and its service providers. NJIT should review
                and confirm these practices before this policy is treated as final.
            </p>

            <h2 className="text-2xl font-semibold text-title">Sign-in and account information</h2>
            <p>
                Sign-in is provided by Clerk. Clerk processes account identifiers, authentication information, and session
                data needed to create and maintain your account. If you choose Google sign-in, Google may provide the profile
                information you authorize, such as your name, email address, and profile picture. The site does not receive
                your Google password. See the <a className="font-semibold text-title underline" href="https://clerk.com/legal/privacy" rel="noopener noreferrer" target="_blank">Clerk Privacy Policy</a> and
                the <a className="font-semibold text-title underline" href="https://policies.google.com/privacy" rel="noopener noreferrer" target="_blank">Google Privacy Policy</a> for their practices.
            </p>

            <h2 className="text-2xl font-semibold text-title">Cookies and session data</h2>
            <p>
                Clerk uses cookies and similar browser storage to keep you signed in, maintain session security, and support
                authentication. Blocking or clearing these items may sign you out or prevent sign-in features from working.
            </p>

            <h2 className="text-2xl font-semibold text-title">Bookmarks and saved updates</h2>
            <p>
                Policy bookmarks are associated with your signed-in account and stored through the site&apos;s backend so they
                can be retrieved when you return. You can remove a policy bookmark in the site. Bookmarks on illustrative
                sample updates are held in memory for the current browser session and are not saved to your account.
            </p>
            <p>
                Admin-created update entries are stored in this browser&apos;s local storage. They remain on this device and
                browser unless cleared, and may be removed by clearing the site&apos;s browser storage. Do not enter sensitive
                personal information in these entries.
            </p>

            <h2 className="text-2xl font-semibold text-title">Searches and policy records</h2>
            <p>
                Search terms and selected filters are sent to the site&apos;s backend to find matching policy records. The site
                also requests account information from Clerk when you use authenticated features. The backend serves policy
                records and account bookmarks. Hosting, authentication, and database providers may process information to
                operate these services. NJIT should confirm applicable logging and retention periods before publication.
            </p>

            <h2 className="text-2xl font-semibold text-title">Your choices</h2>
            <p>
                You can sign out, remove saved policy bookmarks in the site, clear this site&apos;s local browser storage, or
                revoke Google&apos;s access from your Google Account permissions. For account deletion or other privacy
                requests, use the link below.
            </p>
            <a
                className="inline-block font-semibold text-title underline"
                href="https://myaccount.google.com/permissions"
                target="_blank"
                rel="noopener noreferrer"
            >
                Google Account Permissions
            </a>

            <h2 className="text-2xl font-semibold text-title">Contact Us</h2>
            <p>
                For privacy questions or requests, email
                <a
                className="inline-block font-semibold text-title underline"
                href="mailto:CSLA@njit.edu?subject=EVBL%20Index%20Accessibility%20feedback"
            >
                CSLA@njit.edu
            </a>.
            </p>
        </section>
    );
}
