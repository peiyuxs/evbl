import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Search Policies | Electric Vehicle Battery Lifecycle Index",
    description: "Search electric vehicle battery lifecycle policy records by jurisdiction, topic, status, or keyword.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
    return children;
}
