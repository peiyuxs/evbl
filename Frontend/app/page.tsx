import { Map, LatestLegislation, PartnersMarquee, Objectives, } from "@/components"

export default function Home() {
  return (
    <div className="flex flex-1 w-full flex-col h-full">
      <section className="flex min-h-full flex-col gap-5 items-center justify-center text-center">
        <h1 className="font-bold text-title">
          Electric Vehicle Battery Lifecycle Index
        </h1>
        <h3 className="text-title w-[70%]">
          A national framework for tracking and analyzing policy responses
          to EV battery lifecycle management.
        </h3>
      </section>
      <Map />
      <section className="flex min-h-full flex-col items-center justify-center text-center">
        <LatestLegislation />
      </section>
      <section className="bg-white flex h-fit flex-col p-10 gap-5 items-center justify-center text-center" id="objectives">
        <h1 className="font-bold text-title">
          Our Objectives
        </h1>
        <p>
          As the hybrid and electric vehicle (HEV/EV) market grows,
          an increasing number of vehicle batteries are reaching
          end of life (EOL). In many municipalities, however,
          regulation and policy governing battery recycling and
          disposal remain minimal or nonexistent.
          The Electric Vehicle Battery Lifecycle Policy Index
          (EVBL Index) will address this gap as a national framework
          designed to track, classify, and analyze state and
          municipal policy responses to the growing lifecycle management
          challenges associated with EV batteries. In particular,
          it will systematically track how state legislatures,
          municipal governments, and zoning boards regulate EV battery
          lifecycles, especially EOL, and will provide the public
          with an open-access, quantitative research database and
          scoring framework covering all 50 U.S. states.
        </p>
        <Objectives />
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

