import { Map, LatestLegislation, PartnersMarquee, Objectives, } from "@/components"
import Marquee from "react-fast-marquee";

export default function Home() {
  return (
    <div className="flex flex-1 w-full flex-col h-full">
      <section className="flex min-h-full flex-col items-center justify-center text-center">
        <h1 className="font-bold text-title">
          Electric Vehicle Battery Lifecycle Index
        </h1>
        <h2 className="text-title m-5">Subtitle</h2>
      </section>
      <Map />
      <section className="flex min-h-full flex-col items-center justify-center text-center">
        <LatestLegislation />
      </section>
      <section className="bg-white flex min-h-full flex-col items-center justify-center text-center">
        <h1 className="font-bold text-title">
          Our Objectives
          <Objectives />
        </h1>
      </section>
      <section className="flex min-h-full flex-col items-center justify-center text-center">
        <h1 className="font-bold text-title">
          Partners
        </h1>
        {/* Marquee below Partners */}
        <div className="overflow-hidden w-full py-8">
          <div className="flex animate-marquee gap-16" style={{ width: 'max-content' }}>
            <PartnersMarquee />
          </div>
        </div>
      </section>
    </div>
  );
}

