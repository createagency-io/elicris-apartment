"use client";

import { useRef } from "react";
import { gsap, useGSAP, MQ } from "@/lib/gsap";
import { lines } from "@/lib/format";
import { facilities, facilitiesIntro } from "@/data/site";
import { FacilityIcon } from "@/components/ui/FacilityIcon";

/** Fixed "random" start positions so the scatter looks the same on every visit. */
const scatter = [
  { x: -38, y: -30, z: -500, rx: 35, ry: -50 },
  { x: 8, y: -48, z: 250, rx: -40, ry: 30 },
  { x: 44, y: -22, z: -300, rx: 25, ry: 55 },
  { x: -30, y: 34, z: 300, rx: -30, ry: -40 },
  { x: 12, y: 52, z: -650, rx: 50, ry: 20 },
  { x: 40, y: 30, z: 180, rx: -20, ry: -60 },
];

/**
 * 5. FACILITIES
 * Gold line icons float scattered in 3D space, then settle into a neat
 * grid as the section scrolls into view, and their lines draw in.
 */
export function Facilities() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add({ motion: MQ.motion, isMobile: MQ.mobile }, (ctx) => {
        if (!ctx.conditions?.motion) return;
        const spread = ctx.conditions.isMobile ? 0.5 : 1;
        const cells = gsap.utils.toArray<HTMLElement>("[data-fac]");

        const tl = gsap.timeline({
          scrollTrigger: { trigger: "[data-grid]", start: "top 95%", end: "top 30%", scrub: 1 },
        });
        cells.forEach((cell, i) => {
          const s = scatter[i % scatter.length];
          tl.fromTo(
            cell,
            {
              xPercent: s.x * 3 * spread,
              yPercent: s.y * 2.4 * spread,
              z: s.z * spread,
              rotationX: s.rx,
              rotationY: s.ry,
              opacity: 0.25,
            },
            { xPercent: 0, yPercent: 0, z: 0, rotationX: 0, rotationY: 0, opacity: 1, ease: "power2.out", duration: 1 },
            i * 0.06,
          );
        });

        // Lines draw in once the icons have landed.
        gsap.fromTo(
          "[data-fac] svg > *",
          { strokeDasharray: 1, strokeDashoffset: 1 },
          {
            strokeDashoffset: 0,
            duration: 1.8,
            stagger: 0.05,
            ease: "power2.inOut",
            scrollTrigger: { trigger: "[data-grid]", start: "top 45%" },
          },
        );

        // A gentle idle float so the icons never feel completely static.
        gsap.utils.toArray<HTMLElement>("[data-fac-icon]").forEach((icon, i) => {
          gsap.to(icon, { y: -6, duration: 2.4 + (i % 3) * 0.4, ease: "sine.inOut", yoyo: true, repeat: -1, delay: i * 0.2 });
        });

        gsap.from("[data-fac-head]", {
          autoAlpha: 0,
          y: 40,
          stagger: 0.1,
          duration: 1.4,
          ease: "expo.out",
          scrollTrigger: { trigger: root.current, start: "top 70%" },
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section ref={root} id="facilities" aria-label={facilitiesIntro.eyebrow} className="relative overflow-hidden bg-espresso px-5 py-28 sm:px-10 md:py-40">
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-8 md:grid-cols-2 md:items-end">
          <div>
            <p data-fac-head className="eyebrow">{facilitiesIntro.eyebrow}</p>
            <h2 data-fac-head className="display mt-6 text-[15vw] sm:text-8xl lg:text-9xl">
              {lines(facilitiesIntro.title).map((l, i) => (
                <span key={i} className={`block ${i === 1 ? "italic text-brass-light" : ""}`}>
                  {l}
                </span>
              ))}
            </h2>
          </div>
          <p data-fac-head className="max-w-sm leading-relaxed text-ivory-dim md:justify-self-end">
            Hotel-grade service behind a private front door. Everything below is included in every stay.
          </p>
        </div>

        <ul data-grid className="mt-16 grid grid-cols-2 border-t border-l border-ivory/10 md:mt-24 lg:grid-cols-3" style={{ perspective: "1400px" }}>
          {facilities.map((f) => (
            <li
              key={f.title}
              data-fac
              className="border-r border-b border-ivory/10 p-5 will-change-transform sm:p-10"
              style={{ transformStyle: "preserve-3d" }}
            >
              <div data-fac-icon>
                <FacilityIcon name={f.icon} className="h-11 w-11 text-brass sm:h-14 sm:w-14" />
              </div>
              <h3 className="mt-8 font-serif text-2xl leading-tight sm:mt-12 sm:text-3xl">{f.title}</h3>
              <p className="mt-3 text-[0.8rem] leading-relaxed text-ivory-dim sm:text-sm">{f.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
