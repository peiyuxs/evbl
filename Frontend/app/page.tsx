import { Map, LatestLegislation, PartnersMarquee, Objectives, } from "@/components"

export default function Home() {
  return (
    <div className="flex flex-1 w-full flex-col h-full">
      <section className="flex min-h-[65svh] flex-col items-center justify-center gap-5 px-4 py-12 text-center">
        <h1 className="font-bold text-title">
          Electric Vehicle Battery Lifecycle Index
        </h1>
        <p className="max-w-2xl text-xl text-title">
          A national framework for tracking and analyzing policy responses
          to EV battery lifecycle management.
        </p>
      </section>
      <Map />
      <LatestLegislation />
      <section className="bg-white flex h-fit flex-col p-10 gap-5 items-center justify-center text-center" id="objectives">
        <h2 className="font-bold text-title">
          Our Objectives
        </h2>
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
      <section className="flex flex-col items-center gap-8 px-4 py-12 text-center" id="partners">
        <h2 className="font-bold text-title">Partners</h2>
        <PartnersMarquee />
      </section>
    </div>
  );
}

