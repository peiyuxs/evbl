import { TeamMarquee } from "@/components"
import Image from "next/image";

export default function Home() {
    return (
        <div className="flex flex-1 w-full flex-col h-full">
            <section className="flex flex-col p-20">
                <h1 className="font-bold text-title mb-5">
                    About
                </h1>
                <div className="flex h-fit flex-row gap-20">
                    <div className="flex flex-col w-1/2">
                        <p>
                            The Electric Vehicle Battery Lifecycle (EVBL) Policy Index
                            is an ongoing project initially developed as part of the
                            Fall 2026 Senior Capstone course at the New Jersey Institute
                            of Technology’s (NJIT) Ying Wu College of Computing (YWCC).
                            It was initiated and sponsored by NJIT’s Department of Chemistry,
                            Sustainability, and the Circular Economy, which plans to expand
                            the project and establish it as a national precedent for
                            end-of-life electric vehicle battery management.
                            <br></br><br></br>
                            The Capstone team's deliverables included:
                        </p>
                        <ul className="list-disc pl-10 space-y-1">
                            <li>a frontend developed with the Next.js framework;</li>
                            <li>two backend components and a MongoDB database;</li>
                            <li>Python data-harvesting scripts for the LegiScan API;</li>
                            <li>Figma wireframes for frontend modeling;</li>
                            <li>LucidChart UML diagrams for overall modeling;</li>
                            <li>quality assurance and user experience testing.</li>
                        </ul>
                    </div>
                    <div className="flex flex-col w-1/2">
                        <Image src="/openHousePhoto.png"
                            alt="EVBL Index Logo"
                            width={80} height={80}
                            className="w-full h-auto" />
                    </div>
                </div>
            </section>
            <section className="bg-white flex h-fit flex-col p-20" id="objectives">
                <h1 className="font-bold text-title">
                    Our Team
                </h1>
                {/* Marquee below Partners */}
                <div className="w-full h-fit py-8">
                    <div className="flex w-max animate-marquee">
                        <TeamMarquee />
                    </div>
                </div>
            </section>
        </div>
    );
}
