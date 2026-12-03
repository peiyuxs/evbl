"use client";

import Image from "next/image";
import { Marquee } from "./marquee";

export function PartnersMarquee() {
  const partners = [
    { name: "NJIT Department of Chemistry and Environmental Science", logo: "/New_Jersey_IT_logo.svg.webp" },
    { name: "NJIT Jordan Hu College of Science and Liberal Arts", logo: "/New_Jersey_IT_logo.svg.webp" },
    { name: "New Jersey Department of Environmental Protection", logo: "/Seal_of_the_New_Jersey_Department_of_Environmental_Protection.png" },
  ];
  return (
    <Marquee label="partner">
      {(isMoving) => (
        <ul
          className={`flex ${isMoving ? "w-max flex-nowrap px-3" : "w-full flex-wrap"} justify-center gap-6`}
          role="list"
        >
          {partners.map(({ name, logo }) => (
            <li
              key={name}
              className={`flex ${isMoving ? "w-72 shrink-0" : "w-full max-w-72"} flex-col items-center justify-center rounded-2xl border border-lightest-green bg-lightest-green px-8 py-8 text-center font-semibold text-title shadow-lg`}
            >
              <Image src={logo} alt="" width={160} height={128} className="mb-6 h-32 w-full max-w-40 object-contain" />
              <span className="text-lg font-semibold leading-tight break-words">{name}</span>
            </li>
          ))}
        </ul>
      )}
    </Marquee>
  );
}
