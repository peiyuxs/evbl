import { Map } from "@/components/map"
import Image from "next/image";

export default function Home() {
  return (
    <main className="flex flex-1 w-full flex-col">
      <section className="flex min-h-screen flex-col items-center justify-center text-center">
        <h1 className="font-bold text-title pt-33 ">
          Electric Vehicle Battery Lifecycle Index
        </h1>
        <h2 className="text-title m-5">Subtitle</h2>
      </section>
      <Map />
    </main>
  );
}
