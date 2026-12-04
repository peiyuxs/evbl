import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Privacy Policy | Electric Vehicle Battery Lifecycle Index",
};

export default function PrivacyPage() {
    return (
        <section className="mx-auto max-w-3xl space-y-4 px-4 py-12">
            <h1 className="font-bold text-title">Privacy Policy</h1>
            <p className="text-sm text-gray-500">Last updated: December 2026</p>

            <p>
                Electric Vehicle Battery Lifecycle Index (&quot;we,&quot; &quot;us,&quot; or &quot;our&quot;) operates this website.
                This policy explains how we handle information when you choose to sign in using your Google account.
            </p>

            <h2 className="text-2xl font-semibold text-title">Information We Collect via Google Sign-In</h2>
            <p>
                When you sign in with Google, we receive basic profile information from your Google account.
                This typically includes your name, email address, and profile picture. We only access the specific
                data you approve on the Google consent screen (scopes: <code>openid</code>, <code>email</code>, and <code>profile</code>).
            </p>

            <h2 className="text-2xl font-semibold text-title">How We Use Google User Data</h2>
            <p>
                We use the information obtained through Google Sign-In <strong>exclusively for account creation and authentication</strong>.
                We do not access, use, or share any other data from your Google account for advertising, analytics, or any other purpose.
            </p>

            <h2 className="text-2xl font-semibold text-title">Data Sharing</h2>
            <p>
                We do not sell, trade, or otherwise transfer your Google user data to outside parties.
                This does not include trusted third parties (such as Clerk, our authentication provider) who assist us in
                operating our website, so long as those parties agree to keep this information confidential.
            </p>

            <h2 className="text-2xl font-semibold text-title">Data Security</h2>
            <p>
                We implement reasonable security measures to protect your personal information.
                Authentication data is transmitted securely via OAuth 2.0.
            </p>

            <h2 className="text-2xl font-semibold text-title">Your Rights</h2>
            <p>
                You can revoke our access to your Google account at any time through your Google Account permissions page.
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
                If you have questions about this privacy policy, please contact us at{" "}
                <a className="font-semibold text-title underline" href="mailto:your-email@your-domain.com">
                    your-email@your-domain.com
                </a>
                .
            </p>
        </section>
    );
}
