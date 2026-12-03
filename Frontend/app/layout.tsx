import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";
import { NavBar, Footer } from "@/components";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Electric Vehicle Battery Lifecycle Index",
  description: "By the New Jersey Institute of Technology Department of Chemistry, Sustainability, and the Circular Economy",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={inter.variable} suppressHydrationWarning>
        <ClerkProvider>
          <a className="skip-link" href="#main-content">Skip to main content</a>
          <NavBar />
          <main id="main-content" tabIndex={-1}>
            {children}
          </main>
          <Footer />
        </ClerkProvider>
      </body>
    </html>
  );
}
