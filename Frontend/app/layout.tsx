import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Electric Vehicle Battery Lifecycle Index",
  description: "By the New Jersey Institute of Technology Department of Chemistry, Sustainability, and the Circular Economy",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <nav>
          Navbar Here
        </nav>
        {children}
        <footer>
          Footer here
        </footer>
      </body>
    </html>
  );
}
