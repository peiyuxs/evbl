import { Map, LatestLegislation } from "@/components"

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
        </h1>
      </section>
      <section className="flex min-h-full flex-col items-center justify-center text-center">
        <h1 className="font-bold text-title">
          Partners
        </h1>
      </section>
    </div>
  );
}
