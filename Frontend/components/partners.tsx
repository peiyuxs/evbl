"use client";

import Image from "next/image";
import { Marquee } from "./marquee";
import { partnerLogos } from "@/lib/partnerLogos";

export function PartnersMarquee() {
  const partners = [
    { name: "NJIT Department of Chemistry and Environmental Science", logo: partnerLogos.njitCES, href: "https://chemistry.njit.edu/" },
    { name: "NJIT Jordan Hu College of Science and Liberal Arts", logo: partnerLogos.njitCsla, href: "https://csla.njit.edu/" },
    { name: "New Jersey Department of Environmental Protection", logo: partnerLogos.njdep, href: "https://dep.nj.gov/" },
  ];
  return (
    <div className="w-full">
      <Marquee label="partner" title="Partners">
        {(isMoving, isAccessible) => (
          <ul
            className={`flex ${isMoving ? "w-max flex-nowrap px-3" : "w-full flex-wrap"} justify-center gap-6`}
            role="list"
          >
            {partners.map(({ name, logo, href }) => (
              <li
                key={name}
                className={`flex ${isMoving ? "w-72 shrink-0" : "w-full max-w-72"} flex-col items-center justify-center rounded-2xl border border-lightest-green bg-lightest-green px-8 py-8 text-center font-semibold text-title shadow-lg`}
              >
                {isAccessible ? (
                  <a aria-label={`Visit ${name} website (opens in a new tab)`} className="mb-6 block w-full rounded-sm" href={href} rel="noopener noreferrer" target="_blank">
                    <Image src={logo} alt={`${name} logo`} className="h-auto w-full" />
                  </a>
                ) : (
                  <Image src={logo} alt="" className="mb-6 h-auto w-full" />
                )}
                <span className="text-lg font-semibold leading-tight break-words">{name}</span>
              </li>
            ))}
          </ul>
        )}
      </Marquee>
    </div>
  );
}
