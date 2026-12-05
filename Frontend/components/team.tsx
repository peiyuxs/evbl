"use client";

import Image from "next/image";
import { Marquee } from "./marquee";
import { teamHeadshots } from "@/lib/teamHeadshots";

export function TeamMarquee() {
  const team = [
    { name: "Dr. Kevin Belfield", img: teamHeadshots.belfield, title: "Dean of the Jordan Hu College of Science and Liberal Arts at NJIT" },
    { name: "Dr. Zeyuan Qiu", img: teamHeadshots.qiuz, title: "Chair of the Department of Chemistry and Environmental Science at NJIT" },
    { name: "Pei Liao", img: teamHeadshots.pei, title: "Project Manager" },
    { name: "Sophia Luinenberg", img: teamHeadshots.sophia, title: "Backend Lead Developer" },
    { name: "Patrick Pagdatoon", img: teamHeadshots.patrick, title: "Frontend Developer" },
    { name: "Jack Quizhpi", img: teamHeadshots.jack, title: "Backend Developer" },
    { name: "June Carlo Ducut", img: teamHeadshots.june, title: "Quality Assurance" },
    { name: "Caithy Liao", img: teamHeadshots.caithy, title: "Research Assistant" },
    { name: "Gibson Graham", img: teamHeadshots.gibson, title: "Legal Studies" },
    // { name: "Anish Katwal", img: teamHeadshots.anish, title: "PhD Student" },
  ];
  return (
    <Marquee label="team" title="Our Team">
      {(isMoving) => (
        <ul
          className={`flex ${isMoving ? "w-max flex-nowrap px-3" : "w-full flex-wrap"} justify-center gap-6`}
          role="list"
        >
          {team.map(({ name, img, title }) => (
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
            </li>
          ))}
        </ul>
      )}
    </Marquee>
  );
}
