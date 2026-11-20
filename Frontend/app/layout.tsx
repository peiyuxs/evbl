import type { Metadata } from "next";
import { Inter } from "next/font/google";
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
      <body className="flex flex-col h-screen overflow-hidden">
        <NavBar />
        <main className="flex-1 overflow-y-auto scroll-smooth flex flex-col">
          {children}
        </main>
      </body>
    </html>
  );
}
