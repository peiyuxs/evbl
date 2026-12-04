import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Terms of Service | Electric Vehicle Battery Lifecycle Index",
};

export default function TermsPage() {
    return (
        <section className="mx-auto max-w-3xl space-y-4 px-4 py-12">
            <h1 className="font-bold text-title">Terms of Service</h1>
            <p className="text-sm text-gray-500">Last updated: December 2026</p>

            <p>
                Welcome to the Electric Vehicle Battery Lifecycle Index (&quot;the Service&quot;). By accessing or using
                this website, you agree to be bound by these Terms of Service. If you do not agree, please do not use the Service.
            </p>

            <h2 className="text-2xl font-semibold text-title">1. Acceptance of Terms</h2>
            <p>
                By creating an account, signing in with Google, or otherwise using the Service, you confirm that you
                have read, understood, and agree to these Terms. If you are using the Service on behalf of an organization,
                you represent that you have authority to bind that organization to these Terms.
            </p>

            <h2 className="text-2xl font-semibold text-title">2. Description of Service</h2>
            <p>
                The Service provides information and tools related to electric vehicle battery lifecycle data.
                We may update, modify, or discontinue features at any time without prior notice.
            </p>

            <h2 className="text-2xl font-semibold text-title">3. User Accounts and Google Sign-In</h2>
            <p>
                To access certain features, you may sign in using your Google account. You are responsible for maintaining
                the confidentiality of your account and for all activity that occurs under it. You agree to provide accurate
                information and to notify us promptly of any unauthorized use.
            </p>
            <p>
                Our use of information received from Google APIs adheres to the{" "}
                <a
                    className="font-semibold text-title underline"
                    href="https://developers.google.com/terms/api-services-user-data-policy"
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    Google API Services User Data Policy
                </a>
                , including the Limited Use requirements.
            </p>

            <h2 className="text-2xl font-semibold text-title">4. User Responsibilities</h2>
            <p>You agree not to:</p>
            <ul className="list-disc space-y-2 pl-6">
                <li>Use the Service for any unlawful purpose or in violation of any applicable regulations.</li>
                <li>Attempt to gain unauthorized access to the Service, other users&apos; accounts, or related systems.</li>
                <li>Interfere with or disrupt the integrity or performance of the Service.</li>
                <li>Upload or transmit malicious code or content that may harm the Service or other users.</li>
                <li>Scrape, reproduce, or redistribute content from the Service without permission.</li>
            </ul>

            <h2 className="text-2xl font-semibold text-title">5. Intellectual Property</h2>
            <p>
                All content, trademarks, logos, and data provided through the Service are the property of their respective
                owners and are protected by applicable intellectual property laws. You may not use our branding without
                prior written consent.
            </p>

            <h2 className="text-2xl font-semibold text-title">6. Disclaimers</h2>
            <p>
                The Service is provided on an &quot;as is&quot; and &quot;as available&quot; basis. We make no warranties,
                express or implied, regarding the accuracy, reliability, or availability of the Service. Any reliance on
                the information provided is at your own risk.
            </p>

            <h2 className="text-2xl font-semibold text-title">7. Limitation of Liability</h2>
            <p>
                To the fullest extent permitted by law, we shall not be liable for any indirect, incidental, special,
                consequential, or punitive damages arising out of or related to your use of the Service. Our total liability
                for any claim shall not exceed the amount you paid us, if any, in the twelve months preceding the claim.
            </p>

            <h2 className="text-2xl font-semibold text-title">8. Third-Party Services</h2>
            <p>
                The Service integrates with third-party providers, including Google (for authentication) and Clerk (for
                identity management). Your use of those services is also governed by their respective terms and policies.
            </p>

            <h2 className="text-2xl font-semibold text-title">9. Changes to These Terms</h2>
            <p>
                We may update these Terms from time to time. When we do, we will revise the &quot;Last updated&quot; date
                at the top of this page. Your continued use of the Service after changes are posted constitutes acceptance
                of the revised Terms.
            </p>

            <h2 className="text-2xl font-semibold text-title">10. Contact Us</h2>
            <p>
                If you have questions about these Terms, please contact us at{" "}
                <a className="font-semibold text-title underline" href="mailto:your-email@your-domain.com">
                    your-email@your-domain.com
                </a>
                .
            </p>
        </section>
    );
}
