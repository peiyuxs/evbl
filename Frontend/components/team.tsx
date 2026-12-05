"use client";

import Image from "next/image";
import { Marquee } from "./marquee";
import { teamHeadshots } from "@/lib/teamHeadshots";

export function TeamMarquee() {
  const team = [
    { name: "Dr. Kevin Belfield", img: teamHeadshots.belfield, title: "Dean of the Jordan Hu College of Science and Liberal Arts at NJIT" },
    { name: "Dr. Zeyuan Qiu", img: teamHeadshots.qiuz, title: "Chair of the Department of Chemistry and Environmental Science at NJIT" },
    { name: "Pei Liao", img: teamHeadshots.pei, title: "Project Manager", linkedin: "https://www.linkedin.com/in/caabygail" },
    { name: "Sophia Luinenburg", img: teamHeadshots.sophia, title: "Backend Lead Developer", linkedin: "https://www.linkedin.com/in/sophia-luinenburg-086a07446" },
    { name: "Patrick Pagdatoon", img: teamHeadshots.patrick, title: "Frontend Developer", linkedin: "https://www.linkedin.com/in/patrick-david-pagdatoon" },
    { name: "Jack Quizhpi", img: teamHeadshots.jack, title: "Backend Developer", linkedin: "https://www.linkedin.com/in/jack-quizhpi-039737264/" },
    { name: "June Carlo Ducut", img: teamHeadshots.june, title: "Quality Assurance", linkedin: "https://www.linkedin.com/in/june-carlo-ducut-22b281316" },
    { name: "Caithy Liao", img: teamHeadshots.caithy, title: "Research Assistant", linkedin: "https://www.linkedin.com/in/caithy-liao" },
    { name: "Gibson Graham", img: teamHeadshots.gibson, title: "Legal Studies", linkedin: "https://www.linkedin.com/in/gibson-graham-539470371" },
    // { name: "Anish Katwal", img: teamHeadshots.anish, title: "PhD Student" },
  ];
  return (
    <Marquee label="team" title="Our Team">
      {(isMoving) => (
        <ul
          className={`flex ${isMoving ? "w-max flex-nowrap px-3" : "w-full flex-wrap"} justify-center gap-6`}
          role="list"
        >
          {team.map(({ name, img, title, linkedin }) => (
            <li
              key={name}
              className={`flex ${isMoving ? "w-72 shrink-0" : "w-full max-w-72"} flex-col items-center justify-center rounded-2xl border border-lightest-green bg-lightest-green px-8 py-8 text-center font-semibold text-title shadow-lg`}
            >
              {img && <Image src={img} alt={`Portrait of ${name}`} className="mb-6 h-auto w-full max-w-full" />}
              <p className="text-lg leading-tight break-words">
                <span className="font-semibold">{name}</span>
                <br></br>
                <span className="font-normal">{title}</span>
              </p>
              {linkedin && (
                <a
                  href={linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${name} on LinkedIn`}
                  className="mt-3 inline-flex h-10 w-10 items-center justify-center rounded-full text-title hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-500"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="h-6 w-6 fill-current">
                    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0z" />
                  </svg>
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </Marquee>
  );
}
