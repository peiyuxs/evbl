import { Map, LatestLegislation, PartnersMarquee, Objectives, } from "@/components"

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
      <section className="bg-white flex min-h-full flex-col items-center justify-center text-center" id="objectives">
        <h1 className="font-bold text-title">
          Our Objectives
          <Objectives />
        </h1>
      </section>
      <section className="flex min-h-full flex-col items-center justify-center text-center" id="partners">
        <h1 className="font-bold text-title">
          Partners
        </h1>
        {/* Marquee below Partners */}
        <div className="w-full overflow-hidden py-8">
          <div className="flex w-max animate-marquee">
            <PartnersMarquee />
            <PartnersMarquee />
          </div>
        </div>
      </section>
    </div>
  );
}

