"use client";

import { useEffect, useRef } from "react";
import { gsap, useGSAP, EASE_LUX } from "@/lib/gsap";
import { lockScroll } from "@/lib/scroll";
import type { Apartment } from "@/data/site";
import { SafeImage } from "@/components/ui/SafeImage";
import { Price } from "@/components/ui/Price";
import { bedroomsLabel } from "./ApartmentCard";

/** clip-path that matches an on-screen rectangle. */
const rectToInset = (r: DOMRect) =>
  `inset(${r.top}px ${window.innerWidth - r.right}px ${window.innerHeight - r.bottom}px ${r.left}px round 2px)`;

/**
 * Full-screen apartment detail. It grows out of the clicked card
 * (clip-path from the card's rectangle to the full screen) and shrinks
 * back into it on close.
 */
export function ApartmentDetail({
  apartment: a,
  getOriginRect,
  onClose,
  onBook,
}: {
  apartment: Apartment;
  getOriginRect: () => DOMRect | null;
  onClose: () => void;
  onBook: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const closing = useRef(false);

  useGSAP(
    () => {
      lockScroll(true);
      const rect = getOriginRect();
      const tl = gsap.timeline();
      tl.fromTo(
        root.current,
        { clipPath: rect ? rectToInset(rect) : "inset(50% 50% 50% 50%)" },
        { clipPath: "inset(0px 0px 0px 0px round 0px)", duration: 1.1, ease: EASE_LUX },
      )
        .fromTo("[data-hero-img]", { scale: 1.25 }, { scale: 1, duration: 1.6, ease: "expo.out" }, 0)
        .fromTo("[data-reveal]", { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 1, stagger: 0.06, ease: "expo.out" }, 0.55);

      root.current?.querySelector<HTMLButtonElement>("[data-close]")?.focus({ preventScroll: true });
      return () => lockScroll(false);
    },
    { scope: root },
  );

  // Shrink back into the card, then unmount (or go on to booking).
  function close(then?: () => void) {
    const el = root.current;
    if (!el || closing.current) return;
    closing.current = true;
    const rect = getOriginRect();
    gsap
      .timeline({ onComplete: () => (then ? then() : onClose()) })
      .to(el.querySelectorAll("[data-reveal]"), { autoAlpha: 0, duration: 0.3 })
      .to(el, { clipPath: rect ? rectToInset(rect) : "inset(50% 50% 50% 50%)", duration: 0.9, ease: EASE_LUX }, 0.1);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label={a.name}
      className="theme-light fixed inset-0 z-[70] bg-espresso"
      style={{ clipPath: "inset(50% 50% 50% 50%)" }}
    >
      <div className="grid h-full grid-rows-[42svh_1fr] md:grid-cols-[1.15fr_1fr] md:grid-rows-1">
        <div className="relative overflow-hidden">
          <div data-hero-img className="absolute inset-0">
            <SafeImage src={a.image} alt={a.name} fill sizes="(min-width:768px) 55vw, 100vw" quality={85} className="object-cover" />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-espresso/70 to-transparent md:bg-gradient-to-r md:from-transparent md:to-espresso/40" />
        </div>

        <div data-lenis-prevent className="overflow-y-auto overscroll-contain px-6 py-10 sm:px-12 md:py-24 lg:px-16">
          <p data-reveal className="eyebrow">{bedroomsLabel(a)}</p>
          <h2 data-reveal className="display mt-4 text-5xl sm:text-6xl lg:text-7xl">{a.name}</h2>
          <p data-reveal className="mt-4 font-serif text-xl italic text-ivory-dim">{a.tagline}</p>

          <dl data-reveal className="mt-10 grid grid-cols-4 gap-4 border-y border-ivory/10 py-6 text-center">
            {[
              ["Bedrooms", a.bedrooms || "—"],
              ["Baths", a.bathrooms],
              ["Guests", a.sleeps],
              ["m²", a.sizeSqm],
            ].map(([label, value]) => (
              <div key={label}>
                <dd className="font-serif text-3xl">{value}</dd>
                <dt className="mt-1 text-[0.6rem] tracking-[0.25em] text-stone uppercase">{label}</dt>
              </div>
            ))}
          </dl>

          <p data-reveal className="mt-8 max-w-md leading-relaxed text-ivory-dim">{a.description}</p>

          <ul data-reveal className="mt-8 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
            {a.features.map((f) => (
              <li key={f} className="flex items-center gap-3">
                <span className="h-px w-4 bg-brass" />
                {f}
              </li>
            ))}
          </ul>

          <div data-reveal className="mt-10 grid grid-cols-2 gap-3">
            {a.gallery.map((src, i) => (
              <div key={src} className="relative aspect-[4/3] overflow-hidden">
                <SafeImage src={src} alt={`${a.name}, photo ${i + 2}`} fill sizes="(min-width:768px) 20vw, 45vw" quality={60} className="object-cover" />
              </div>
            ))}
          </div>

          <div data-reveal className="mt-10 flex flex-wrap items-center justify-between gap-6 pb-10">
            <p className="text-ivory-dim">
              from <Price amount={a.priceFrom} className="font-serif text-3xl text-ivory" /> / night
            </p>
            <button type="button" className="btn-primary" onClick={() => close(onBook)}>
              Check availability
            </button>
          </div>
        </div>
      </div>

      <button
        type="button"
        data-close
        onClick={() => close()}
        aria-label="Close"
        className="absolute top-4 right-4 flex h-12 w-12 items-center justify-center rounded-full border border-ivory/25 bg-espresso/60 backdrop-blur-md transition-colors hover:border-brass sm:top-6 sm:right-8"
      >
        <span className="absolute h-px w-5 rotate-45 bg-ivory" />
        <span className="absolute h-px w-5 -rotate-45 bg-ivory" />
      </button>
    </div>
  );
}
