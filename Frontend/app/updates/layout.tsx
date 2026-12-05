import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = {
    title: "Policy Updates | Electric Vehicle Battery Lifecycle Index",
    description: "Browse illustrative and locally saved updates about electric vehicle battery lifecycle policy.",
};

export default function Layout() {
    notFound();
}
