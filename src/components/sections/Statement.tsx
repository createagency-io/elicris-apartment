"use client";

import { Fragment, useRef } from "react";
import { gsap, useGSAP, MQ } from "@/lib/gsap";
import { statement } from "@/data/site";
import { SafeImage } from "@/components/ui/SafeImage";

/**
 * 2. STATEMENT
 * A large serif sentence that lights up word by word (grey → ivory) as you scroll.
 */
export function Statement() {
  const root = useRef<HTMLElement>(null);
  const words = statement.text.split(" ");

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MQ.motion, () => {
        gsap.fromTo(
          "[data-word]",
          { opacity: 0.16 },
          {
            opacity: 1,
            ease: "none",
            stagger: 0.1,
            scrollTrigger: {
              trigger: "[data-stage]",
              start: "top top",
              end: "bottom bottom",
              scrub: 0.6,
            },
          },
        );
        gsap.fromTo("[data-stmt-bg]", { scale: 1.18 }, {
          scale: 1,
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "top bottom", end: "bottom bottom", scrub: true },
        });
        gsap.from("[data-rule]", {
          scaleX: 0,
          duration: 1.6,
          ease: "expo.out",
          scrollTrigger: { trigger: root.current, start: "top 70%" },
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section ref={root} aria-label={statement.eyebrow} className="relative bg-espresso">
      <div data-stage className="relative h-[220svh] motion-reduce:h-auto">
        <div className="sticky top-0 isolate flex min-h-svh flex-col items-center justify-center overflow-hidden px-6 py-24 text-center sm:px-10">
          <div aria-hidden="true" className="absolute inset-0 -z-10">
            <div data-stmt-bg className="absolute inset-0 will-change-transform">
              <SafeImage src={statement.background} alt="" fill sizes="100vw" quality={60} className="object-cover" />
            </div>
            <div className="absolute inset-0 bg-espresso/85" />
            <div className="absolute inset-0 bg-[radial-gradient(90%_70%_at_50%_50%,transparent_0%,var(--color-espresso)_100%)]" />
          </div>
          <p className="eyebrow mb-10">{statement.eyebrow}</p>
          <p className="display max-w-6xl text-[11vw] leading-[1.02] sm:text-[7.2vw] lg:text-[6vw]">
            {words.map((word, i) => {
              const gold = statement.emphasis.includes(word);
              return (
                <Fragment key={i}>
                  <span data-word className={`inline-block ${gold ? "italic text-brass-light" : "text-ivory"}`}>
                    {word}
                  </span>{" "}
                </Fragment>
              );
            })}
          </p>
          <div data-rule className="rule mt-14 w-40 origin-center" />
        </div>
      </div>
    </section>
  );
}
