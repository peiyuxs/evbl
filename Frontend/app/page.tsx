import { Map, LatestLegislation, PartnersMarquee, Objectives, } from "@/components"

export default function Home() {
  return (
    <div className="flex flex-1 w-full flex-col h-full">
      <section className="home-hero flex flex-col items-center justify-center gap-5 px-4 py-12 text-center md:px-12">
        <h1 className="font-bold text-balance text-title">
          Electric Vehicle Battery Lifecycle Index
        </h1>
        <p className="max-w-2xl text-xl text-title">
          A national framework for tracking and analyzing policy responses
          to EV battery lifecycle management.
        </p>
      </section>
      <Map />
      <LatestLegislation />
      <section className="bg-white flex h-fit flex-col px-4 py-16 justify-center md:px-12" id="objectives">
        <div className="flex w-full flex-col items-center gap-5 text-center">
          <h2 className="font-bold text-title">
            Our Objectives
          </h2>
          <p className="max-w-3xl leading-relaxed">
            As the hybrid and electric vehicle (HEV/EV) market grows,
            an increasing number of vehicle batteries are reaching
            end of life (EOL). In many municipalities, however,
            regulation and policy governing battery recycling and
            disposal remain minimal or nonexistent.
          </p>
          <p className="max-w-3xl leading-relaxed">
            The Electric Vehicle Battery Lifecycle Policy Index
            (EVBL Index) will address this gap as a national framework
            designed to track, classify, and analyze state and
            municipal policy responses to the growing lifecycle management
            challenges associated with EV batteries.
          </p>
          <p className="max-w-3xl leading-relaxed">
            The index will track how state legislatures,
            municipal governments, and zoning boards regulate EV battery
            lifecycles, especially EOL, and will provide the public
            with an open-access, quantitative research database and
            scoring framework covering all 50 U.S. states.
          </p>
          <Objectives />
        </div>
      </section>
      <section className="flex flex-col gap-8 px-4 py-16 md:px-12" id="partners">
        <PartnersMarquee />
      </section>
    </div>
  );
}
