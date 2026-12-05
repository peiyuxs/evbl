import { TeamMarquee } from "@/components"
import Image from "next/image";

import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "About | Electric Vehicle Battery Lifecycle Index",
    description: "Learn about the EVBL Policy Index, its NJIT capstone origins, project goals, and contributors.",
};

export default function AboutPage() {
    return (
        <div className="flex flex-1 w-full flex-col h-full">
            <section className="flex flex-col p-4 py-12 md:p-12">
                <div className="flex flex-col gap-8 md:flex-row">
                    <div className="about-copy min-w-0 space-y-4 md:w-1/2">
                        <h1 className="font-bold text-title mb-5">
                            About
                        </h1>
                        <p>
                            The Electric Vehicle Battery Lifecycle (EVBL) Policy Index
                            is an ongoing project initially developed as part of the
                            Fall 2026 Senior Capstone course at the New Jersey Institute
                            of Technology’s (NJIT) Ying Wu College of Computing (YWCC).
                        </p>
                        <p>
                            It was initiated and sponsored by NJIT’s Department of Chemistry
                            and Environmental Science, which plans to expand
                            the project and establish it as a national precedent for
                            end-of-life electric vehicle battery management.
                        </p>
                        <div className="flex flex-col gap-2">
                        <h3 className="font-bold text-title">Capstone project deliverables:</h3>
                        <ul className="list-disc pl-10 space-y-1">
                            <li>a frontend developed with the Next.js framework</li>
                            <li>two backend components and a MongoDB database</li>
                            <li>Python data-harvesting scripts for the LegiScan API</li>
                            <li>Figma wireframes for frontend modeling</li>
                            <li>LucidChart UML diagrams for overall modeling</li>
                            <li>quality assurance and user experience testing</li>
                        </ul>
                        </div>
                        <div className="flex flex-col gap-2">
                            <h3 className="font-bold text-title">This Project is Open Source!</h3>
                            <p>
                                Check out our code on{" "}
                                <a
                                    href="https://github.com/peiyuxs/evbl"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="underline"
                                >
                                    GitHub
                                </a>.
                            </p>
                        </div>
                    </div>
                    <div className="min-w-0 md:w-1/2">
                        <Image src="/openHousePhoto.png"
                            alt="EVBL Index project open house"
                            width={1206} height={896}
                            className="h-auto w-full md:h-full md:object-cover" />
                    </div>
                </div>
            </section>
            <section className="flex flex-col gap-8 bg-white px-4 py-12 md:px-12">
                <TeamMarquee />
            </section>
        </div>
    );
}
