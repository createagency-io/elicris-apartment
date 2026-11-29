"use client";

import { useRef, useState } from "react";
import { gsap, useGSAP, EASE_LUX } from "@/lib/gsap";
import { lockScroll } from "@/lib/scroll";
import { markIntroDone } from "@/lib/intro";
import { prefersReducedMotion } from "@/lib/format";
import { brand } from "@/data/site";
import { Monogram } from "@/components/ui/Monogram";

/**
 * 0. PRELOADER
 * The monogram draws itself in a thin gold line while a 0–100 counter runs,
 * then the screen splits down the middle and opens like a pair of doors.
 */
export function Preloader() {
  const root = useRef<HTMLDivElement>(null);
  const [gone, setGone] = useState(false);

  useGSAP(
    () => {
      lockScroll(true);
      let unlocked = false;
      const unlock = () => {
        if (unlocked) return;
        unlocked = true;
        lockScroll(false);
      };
      const q = gsap.utils.selector(root);
      const counter = { value: 0 };
      const counterEl = q("[data-counter]")[0] as HTMLElement;

      const finish = () => {
        unlock();
        markIntroDone();
        setGone(true);
      };

      if (prefersReducedMotion()) {
        gsap.set(q("[data-draw]"), { opacity: 1 });
        gsap.set(q("[data-fill]"), { fillOpacity: 1 });
        counterEl.textContent = "100";
        gsap.to(root.current, { autoAlpha: 0, duration: 0.5, delay: 0.4, onComplete: finish });
        return unlock;
      }

      // Prepare each stroke so it can be "drawn" by animating its dash offset.
      const paths = q<SVGGeometryElement>("[data-draw]");
      paths.forEach((p) => {
        const len = p.getTotalLength();
        gsap.set(p, { strokeDasharray: len, strokeDashoffset: len });
      });
      gsap.set(q("[data-fill]"), { fillOpacity: 0 });

      const fontsReady = document.fonts?.ready ?? Promise.resolve();
      const tl = gsap.timeline({ paused: true, onComplete: finish });

      tl.from(q("[data-fade]"), { autoAlpha: 0, y: 12, duration: 1, stagger: 0.12, ease: "power2.out" }, 0)
        .to(paths, { strokeDashoffset: 0, duration: 2.0, stagger: 0.14, ease: "power2.inOut" }, 0.1)
        // …then the "e" fills in with gold.
        .to(q("[data-fill]"), { fillOpacity: 1, duration: 0.9, ease: "power2.out" }, 1.7)
        .to(
          counter,
          {
            value: 100,
            duration: 2.6,
            ease: "power2.inOut",
            onUpdate: () => {
              counterEl.textContent = String(Math.round(counter.value));
            },
          },
          0,
        )
        .to(q("[data-progress]"), { scaleX: 1, duration: 2.6, ease: "power2.inOut" }, 0)
        // The doors part.
        .addLabel("open", "+=0.15")
        .to(q("[data-fade], [data-progress-wrap]"), { autoAlpha: 0, duration: 0.5 }, "open")
        .to(q("[data-mark]"), { scale: 0.92, autoAlpha: 0, duration: 0.8, ease: "power2.in" }, "open")
        .fromTo(q("[data-seam]"), { scaleY: 0 }, { scaleY: 1, duration: 0.7, ease: "power3.inOut" }, "open+=0.2")
        .to(q("[data-door='left']"), { xPercent: -100, duration: 1.5, ease: EASE_LUX }, "open+=0.75")
        .to(q("[data-door='right']"), { xPercent: 100, duration: 1.5, ease: EASE_LUX }, "open+=0.75")
        .to(q("[data-seam]"), { autoAlpha: 0, duration: 0.4 }, "open+=0.8");

      // Start once the fonts are in (max 1.2s wait) so the hero text never flashes.
      Promise.race([fontsReady, new Promise((r) => setTimeout(r, 1200))]).then(() => tl.play());

      // Always release the scroll lock if this component unmounts early.
      return unlock;
    },
    { scope: root },
  );

  if (gone) return null;

  return (
    <div
      ref={root}
      className="preloader fixed inset-0 z-[100] flex items-center justify-center"
      aria-label="Loading"
      role="status"
    >
      {/* The two "doors" */}
      <div data-door="left" className="absolute inset-y-0 left-0 w-[calc(50%+1px)] bg-espresso" />
      <div data-door="right" className="absolute inset-y-0 right-0 w-[calc(50%+1px)] bg-espresso" />
      <div data-seam className="absolute inset-y-0 left-[calc(50%-0.5px)] w-px origin-top bg-brass" style={{ transform: "scaleY(0)" }} />

      <div className="relative flex flex-col items-center">
        <div data-mark>
          <Monogram className="h-28 w-28 text-brass sm:h-36 sm:w-36" strokeWidth={0.6} />
        </div>
        <p data-fade className="eyebrow mt-8 text-center text-ivory-dim">
          {brand.name} <span className="text-brass">·</span> {brand.area}
        </p>
      </div>

      <div className="absolute inset-x-6 bottom-8 flex items-end justify-between sm:inset-x-10 sm:bottom-10">
        <p data-fade className="eyebrow text-stone">Lagos, Nigeria</p>
        <p data-fade className="display text-5xl text-ivory tabular-nums sm:text-7xl">
          <span data-counter>0</span>
        </p>
      </div>
      <div data-progress-wrap className="absolute inset-x-6 bottom-6 h-px bg-ivory/10 sm:inset-x-10 sm:bottom-8">
        <div data-progress className="h-full origin-left bg-brass" style={{ transform: "scaleX(0)" }} />
      </div>
    </div>
  );
}
