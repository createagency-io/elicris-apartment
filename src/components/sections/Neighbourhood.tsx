"use client";

import { useRef } from "react";
import { gsap, useGSAP, MQ } from "@/lib/gsap";
import { lines } from "@/lib/format";
import { neighbourhood } from "@/data/site";
import { Monogram } from "@/components/ui/Monogram";

// The map is drawn on a 1000 × 700 canvas; places use 0–100% coordinates.
const W = 1000;
const H = 700;
const pt = (x: number, y: number) => ({ x: (x / 100) * W, y: (y / 100) * H });
const TILT = 48; // degrees the map leans back

/** Stylised streets. Decorative, not geographically exact. */
const streets = {
  major: [
    "M-20 250 C 200 230 380 300 520 280 S 820 200 1020 230",
    "M300 -20 C 330 160 420 320 430 460 S 380 640 420 720",
    "M620 -20 C 600 180 560 330 610 470 S 760 640 820 720",
  ],
  minor: [
    "M-20 470 C 180 450 320 520 520 500 S 860 420 1020 460",
    "M-20 600 C 220 580 400 640 600 610 S 880 560 1020 590",
    "M120 -20 C 140 200 120 420 200 720",
    "M780 -20 C 770 160 830 360 800 520 S 900 680 940 720",
    "M330 380 C 400 360 470 420 560 400",
    "M360 420 Q 420 470 520 450",
    "M400 330 Q 470 350 540 330",
    "M470 300 Q 450 400 480 520",
  ],
};

/**
 * 6. THE NEIGHBOURHOOD
 * The map leans back in 3D, a gold pin drops on the apartment, and routes
 * draw out to nearby places with drive times. The pin and labels are
 * counter-rotated, so they stand upright on the tilted map.
 */
export function Neighbourhood() {
  const root = useRef<HTMLElement>(null);
  const home = pt(neighbourhood.home.x, neighbourhood.home.y);

  const route = (x: number, y: number) => {
    const p = pt(x, y);
    // Gentle curve: control point pushed sideways from the midpoint.
    const mx = (home.x + p.x) / 2 + (p.y - home.y) * 0.18;
    const my = (home.y + p.y) / 2 - (p.x - home.x) * 0.18;
    return `M${home.x} ${home.y} Q ${mx} ${my} ${p.x} ${p.y}`;
  };

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add({ motion: MQ.motion, reduce: MQ.reduce, isMobile: MQ.mobile }, (ctx) => {
        const { reduce, isMobile } = ctx.conditions as { reduce: boolean; isMobile: boolean };
        const tilt = isMobile ? TILT * 0.75 : TILT;
        gsap.set("[data-place-label], [data-pin]", { xPercent: -50 });

        if (reduce) {
          gsap.set("[data-plane]", { rotationX: tilt });
          gsap.set("[data-upright]", { rotationX: -tilt });
          gsap.set("[data-route]", { strokeDashoffset: 0 });
          return;
        }

        gsap.set("[data-route]", { strokeDasharray: 1, strokeDashoffset: 1 });
        gsap.set("[data-pin]", { y: -160, autoAlpha: 0 });
        gsap.set("[data-place-label]", { autoAlpha: 0, y: 14 });
        gsap.set("[data-place-dot], [data-ring]", { scale: 0 });

        const tl = gsap.timeline({
          defaults: { ease: "power2.inOut" },
          scrollTrigger: {
            trigger: root.current,
            start: "top top",
            end: "+=170%",
            pin: true,
            scrub: 0.8,
            anticipatePin: 1,
          },
        });

        tl.from("[data-loc-head]", { autoAlpha: 0, y: 40, stagger: 0.05, duration: 0.3, ease: "power2.out" }, 0)
          .fromTo("[data-plane]", { rotationX: 0, scale: 1.08 }, { rotationX: tilt, scale: 1, duration: 1 }, 0)
          .fromTo("[data-upright]", { rotationX: 0 }, { rotationX: -tilt, duration: 1 }, 0)
          .to("[data-pin]", { y: 0, autoAlpha: 1, duration: 0.45, ease: "bounce.out" }, 0.85)
          .to("[data-ring]", { scale: 1, duration: 0.3, ease: "back.out(2)" }, 1.15)
          .to("[data-route]", { strokeDashoffset: 0, duration: 0.6, stagger: 0.12, ease: "power1.inOut" }, 1.2)
          .to("[data-place-dot]", { scale: 1, duration: 0.2, stagger: 0.12, ease: "back.out(3)" }, 1.6)
          .to("[data-place-label]", { autoAlpha: 1, y: 0, duration: 0.25, stagger: 0.12, ease: "power2.out" }, 1.65)
          .to({}, { duration: 0.4 });

        // The ring under the pin keeps softly pulsing.
        gsap.to("[data-pulse]", { scale: 2.6, opacity: 0, duration: 2.4, repeat: -1, ease: "power2.out" });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section ref={root} id="location" aria-label={neighbourhood.eyebrow} className="theme-light relative flex min-h-svh flex-col overflow-hidden bg-espresso px-5 pt-24 pb-10 sm:px-10 md:flex-row md:items-center md:gap-10">
      {/* Text + list of places */}
      <div className="relative z-10 md:w-[34%] md:shrink-0">
        <p data-loc-head className="eyebrow">{neighbourhood.eyebrow}</p>
        <h2 data-loc-head className="display mt-5 text-[11vw] sm:text-6xl lg:text-7xl">
          {lines(neighbourhood.title).map((l, i) => (
            <span key={i} className={`block ${i === 1 ? "italic text-brass-light" : ""}`}>
              {l}
            </span>
          ))}
        </h2>
        <p data-loc-head className="mt-5 hidden max-w-sm text-sm leading-relaxed text-ivory-dim sm:block">
          {neighbourhood.body}
        </p>
        <ul data-loc-head className="mt-8 hidden space-y-3 md:block">
          {neighbourhood.places.map((p) => (
            <li key={p.name} className="flex items-baseline justify-between gap-4 border-b border-ivory/10 pb-3 text-sm">
              <span className="text-ivory-dim">{p.name}</span>
              <span className="font-serif text-lg text-brass-light">{p.time}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* 3D map */}
      <div className="relative flex flex-1 items-center justify-center" style={{ perspective: "1400px", perspectiveOrigin: "50% 15%" }}>
        <div
          data-plane
          className="relative w-[118%] max-w-[980px] md:w-full"
          style={{ aspectRatio: `${W} / ${H}`, transformStyle: "preserve-3d", transformOrigin: "50% 60%" }}
        >
          <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" aria-hidden="true">
            <defs>
              <radialGradient id="map-fade" cx="50%" cy="55%" r="60%">
                <stop offset="0" style={{ stopColor: "var(--color-espresso-2)" }} />
                <stop offset="1" style={{ stopColor: "var(--color-espresso)" }} />
              </radialGradient>
              <pattern id="map-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M40 0H0V40" fill="none" className="stroke-ivory" strokeOpacity="0.06" />
              </pattern>
              <linearGradient id="map-edge" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" style={{ stopColor: "var(--color-espresso)" }} stopOpacity="1" />
                <stop offset="0.25" style={{ stopColor: "var(--color-espresso)" }} stopOpacity="0" />
              </linearGradient>
            </defs>
            <rect width={W} height={H} fill="url(#map-fade)" />
            <rect width={W} height={H} fill="url(#map-grid)" />

            {/* Ikeja GRA district */}
            <path
              d="M330 300 C 380 250 540 250 590 310 S 600 470 530 500 S 340 500 320 430 Z"
              className="fill-brass stroke-brass"
              fillOpacity="0.08"
              strokeOpacity="0.35"
              strokeDasharray="4 6"
            />
            <text x="345" y="290" className="fill-brass-light" fillOpacity="0.8" fontSize="13" letterSpacing="4" fontFamily="var(--font-inter)">
              IKEJA GRA
            </text>

            {/* Airport runways */}
            <g transform="translate(220 112) rotate(-18)" className="stroke-ivory" strokeOpacity="0.25" fill="none">
              <rect x="-110" y="-6" width="220" height="12" />
              <rect x="-80" y="22" width="170" height="8" />
            </g>

            {streets.major.map((d) => (
              <path key={d} d={d} fill="none" className="stroke-ivory" strokeOpacity="0.2" strokeWidth="3" />
            ))}
            {streets.minor.map((d) => (
              <path key={d} d={d} fill="none" className="stroke-ivory" strokeOpacity="0.1" strokeWidth="1.2" />
            ))}

            {/* Routes from the apartment */}
            {neighbourhood.places.map((p) => (
              <path
                key={p.name}
                data-route
                pathLength={1}
                d={route(p.x, p.y)}
                fill="none"
                className="stroke-chocolate"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            ))}

            <rect width={W} height={H} fill="url(#map-edge)" />
          </svg>

          {/* Places: a flat dot on the map + an upright label */}
          {neighbourhood.places.map((p) => (
            <div key={p.name} className="absolute" style={{ left: `${p.x}%`, top: `${p.y}%`, transformStyle: "preserve-3d" }}>
              <span data-place-dot className="absolute -top-1.5 -left-1.5 h-3 w-3 rounded-full border border-brass-light bg-espresso" />
              <div data-upright className="absolute bottom-0 left-0 origin-bottom" style={{ transformStyle: "preserve-3d" }}>
                <div data-place-label className="pb-4 text-center whitespace-nowrap">
                  <span className="block rounded-full bg-chocolate px-2.5 py-1 text-[0.6rem] font-medium tracking-[0.12em] text-cream sm:text-xs">
                    {p.time}
                  </span>
                  <span className="mt-1.5 block text-[0.6rem] tracking-[0.08em] text-ivory sm:text-xs">{p.name}</span>
                </div>
              </div>
            </div>
          ))}

          {/* Home pin */}
          <div className="absolute" style={{ left: `${neighbourhood.home.x}%`, top: `${neighbourhood.home.y}%`, transformStyle: "preserve-3d" }}>
            <span data-ring className="absolute -top-5 -left-5 h-10 w-10 rounded-full border border-brass-light/80">
              <span data-pulse className="absolute inset-0 rounded-full border border-brass-light" />
            </span>
            <div data-upright className="absolute bottom-0 left-0 origin-bottom" style={{ transformStyle: "preserve-3d" }}>
              <div data-pin className="flex flex-col items-center">
                <span className="mb-2 rounded-full border border-brass/50 bg-espresso/80 px-3 py-1 text-[0.6rem] tracking-[0.2em] whitespace-nowrap text-brass-light uppercase backdrop-blur-sm">
                  {neighbourhood.home.label}
                </span>
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-terracotta shadow-[0_0_40px_rgba(217,170,118,0.55)] ring-2 ring-cream">
                  <Monogram className="h-9 w-9 text-cream" ring={false} strokeWidth={0} />
                </span>
                <span className="h-10 w-px bg-gradient-to-b from-brass to-transparent" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
