"use client";

import Image from "next/image";
import { Marquee } from "./marquee";

export function TeamMarquee() {
  const team = [
    { name: "Dr. Zeyuan Qiu", img: "/headshots/qiuz.png", title: "Chair of NJIT Jordan Hu College of Science and Liberal Arts" },
    { name: "Dr. Kevin Belfield", img: "/headshots/belfield.png", title: "Dean of NJIT College of Science and Liberal Arts"  },
    { name: "Pei Liao", img: "/headshots/pei.jpg", title: "Project Manager"  },
    { name: "Sophia Luinenberg", img: "/headshots/sophia.jpg", title: "Backend Lead Developer"  },
    { name: "Patrick Pagdatoon", img: "/headshots/patrick.jpg", title: "Frontend Developer"  },
    { name: "Jack Quizhpi", img: "/headshots/jack.jpg", title: "Backend Developer"  },
    { name: "June Carlo Ducut", img: "/headshots/june.jpg", title: "Quality Assurance"  },
    { name: "Caithy Liao", img: "/headshots/caithy.jpg", title: "Research Assistant"  },
    { name: "Gibson Graham", img: "/headshots/gibson.jpg", title: "Law Student"  },
  ];
  return (
    <Marquee label="team">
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
              <div className="relative mb-6 size-50">
                <Image src={img} alt="" fill sizes="8rem" className="object-cover object-top" />
              </div>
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
