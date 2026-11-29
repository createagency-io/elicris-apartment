"use client";

import { useRef } from "react";
import { gsap, useGSAP, MQ } from "@/lib/gsap";
import { brand, footer } from "@/data/site";

/**
 * 10. FOOTER
 * A huge ELICRIS wordmark rises letter by letter as you reach the end.
 */
export function Footer() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MQ.motion, () => {
        gsap.fromTo(
          "[data-letter]",
          { yPercent: 105 },
          {
            yPercent: 0,
            ease: "power3.out",
            stagger: 0.06,
            scrollTrigger: { trigger: root.current, start: "top 85%", end: "bottom bottom", scrub: 1 },
          },
        );
        gsap.from("[data-foot]", {
          autoAlpha: 0,
          y: 20,
          stagger: 0.08,
          duration: 1.2,
          ease: "expo.out",
          scrollTrigger: { trigger: "[data-foot-grid]", start: "top 92%" },
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  const link = "transition-colors duration-500 hover:text-brass-light";

  return (
    <footer ref={root} className="theme-light relative overflow-hidden bg-espresso px-5 pt-24 pb-8 sm:px-10">
      <div className="rule mb-16 opacity-30" />

      <h2 aria-label={footer.wordmark} className="display flex justify-between overflow-hidden pb-[0.04em] text-[22vw] leading-[0.8] text-ivory">
        {footer.wordmark.split("").map((ch, i) => (
          <span key={i} data-letter aria-hidden="true" className="inline-block">
            {ch}
          </span>
        ))}
      </h2>

      <div data-foot-grid className="mt-14 grid gap-10 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div data-foot>
          <p className="eyebrow mb-4">Address</p>
          <address className="not-italic leading-relaxed text-ivory-dim">{brand.address}</address>
        </div>
        <div data-foot>
          <p className="eyebrow mb-4">Call or WhatsApp</p>
          <a href={brand.phoneHref} className={`${link} text-ivory-dim`}>
            {brand.phoneDisplay}
          </a>
        </div>
        <div data-foot>
          <p className="eyebrow mb-4">Follow</p>
          <a href={brand.instagramUrl} target="_blank" rel="noreferrer" className={`${link} text-ivory-dim`}>
            Instagram {brand.instagramHandle}
          </a>
        </div>
        <div data-foot>
          <p className="eyebrow mb-4">Part of</p>
          <a href={brand.parentUrl} target="_blank" rel="noreferrer" className={`${link} text-ivory-dim`}>
            {brand.parent} · elicrishotels.com ↗
          </a>
        </div>
      </div>

      <div className="mt-16 flex flex-col gap-2 border-t border-ivory/10 pt-6 text-xs text-stone sm:flex-row sm:justify-between">
        <p>© {brand.parent}. {footer.line}</p>
        <p>{brand.area}, {brand.city}</p>
      </div>
    </footer>
  );
}
