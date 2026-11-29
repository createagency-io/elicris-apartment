"use client";

import { useRef } from "react";
import { gsap, useGSAP, MQ } from "@/lib/gsap";
import { onIntroDone } from "@/lib/intro";
import { scrollToTarget } from "@/lib/scroll";
import { lines } from "@/lib/format";
import { brand, hero } from "@/data/site";
import { SafeImage } from "@/components/ui/SafeImage";
import { withBase } from "@/lib/paths";
import { Emphasis } from "@/components/ui/Emphasis";
import { HeroFrameSequence, type FrameConfig } from "./HeroFrameSequence";

type HeroProps = {
  /**
   * Swap the layered-photo walk-in for a filmed image sequence.
   * Pass { count, path } (see HeroFrameSequence) or set `hero.frames` in
   * src/data/site.ts. `null` = layered photos (the current demo).
   */
  frames?: FrameConfig | null;
};

/**
 * 1. HERO: "THE ARRIVAL"
 *
 * A 2.5D walk-in, scrubbed by scroll. The section is ~4 screens tall and
 * its stage is `sticky`, so the visitor scrolls *through* the scene:
 *
 *   gate opens → a gold archway glows in → push through the arch to the
 *   front door → the doors swing open (3D) → the living room warms up →
 *   "A home in GRA, serviced like a hotel."
 *
 * Every step is a transform/opacity/clip-path tween, which keeps it at
 * 60fps on mid-range phones.
 */
export function Hero({ frames = hero.frames }: HeroProps) {
  const section = useRef<HTMLElement>(null);
  const tourVideo = useRef<HTMLVideoElement>(null);

  // Start downloading the walkthrough shortly before it's revealed; play it
  // only while it's on screen (after the doors open), pause otherwise.
  const syncTour = (progress: number, active: boolean) => {
    const v = tourVideo.current;
    if (!v) return;
    if (progress > 0.45 && v.preload !== "auto") {
      v.preload = "auto";
      v.load();
    }
    if (active && progress > 0.64) {
      if (v.paused) v.play().catch(() => {});
    } else if (!v.paused) {
      v.pause();
    }
  };
  const useFrames = Boolean(frames);

  useGSAP(
    () => {
      const q = gsap.utils.selector(section);
      const mm = gsap.matchMedia();

      // Intro text animates in when the preloader doors open.
      gsap.set(q("[data-intro-item]"), { autoAlpha: 0, y: 30 });
      const stopIntro = onIntroDone(() => {
        gsap.to(q("[data-intro-item]"), {
          autoAlpha: 1,
          y: 0,
          duration: 1.6,
          stagger: 0.14,
          delay: 0.15,
          ease: "expo.out",
        });
      });

      mm.add({ isMobile: MQ.mobile, motion: MQ.motion, reduce: MQ.reduce }, (ctx) => {
        const { isMobile, reduce } = ctx.conditions as { isMobile: boolean; reduce: boolean };

        // Reduced motion: show the finished scene, no scroll effects.
        if (reduce) {
          gsap.set(q("[data-street], [data-door-scene], [data-gate], [data-arch], [data-intro]"), { autoAlpha: 0 });
          gsap.set(q("[data-living-img]"), { scale: 1 });
          gsap.set(q("[data-living-shade]"), { opacity: 0.35 });
          gsap.set(q("[data-warm], [data-glow]"), { opacity: 1 });
          gsap.set(q("[data-tour]"), { autoAlpha: 1 });
          gsap.set(q("[data-line]"), { y: 0, yPercent: 0 });
          gsap.set(q("[data-cta], [data-final-eyebrow]"), { autoAlpha: 1, y: 0 });
          return;
        }

        // The archway: small on the street, then it fills the screen.
        const archSmall = isMobile
          ? "inset(30% 22% 16% 22% round 40vw 40vw 0vw 0vw)"
          : "inset(26% 38% 14% 38% round 20vw 20vw 0vw 0vw)";
        const archClosed = isMobile
          ? "inset(84% 22% 16% 22% round 40vw 40vw 0vw 0vw)"
          : "inset(86% 38% 14% 38% round 20vw 20vw 0vw 0vw)";
        const archFull = "inset(0% 0% 0% 0% round 0vw 0vw 0vw 0vw)";

        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: section.current,
            start: "top top",
            end: "bottom bottom",
            scrub: isMobile ? 0.6 : 1,
            onUpdate: (self) => syncTour(self.progress, self.isActive),
            onLeave: () => syncTour(1, false),
            onLeaveBack: () => syncTour(0, false),
          },
        });

        // Intro text drifts away as you start walking.
        tl.to(q("[data-intro]"), { autoAlpha: 0, y: -60, duration: 0.1 }, 0.03);
        tl.to(q("[data-hint]"), { autoAlpha: 0, duration: 0.05 }, 0);

        if (!useFrames) {
          // Gate swings apart (foreground layer moves fastest → depth).
          tl.to(q("[data-gate-left]"), { xPercent: -105, duration: 0.24, ease: "power1.in" }, 0)
            .to(q("[data-gate-right]"), { xPercent: 105, duration: 0.24, ease: "power1.in" }, 0)
            .to(q("[data-gate]"), { scale: 1.25, duration: 0.24 }, 0)
            .to(q("[data-street-img]"), { scale: 1.22, duration: 0.3 }, 0)

            // Golden archway appears, then fills with the front-door view.
            .fromTo(q("[data-arch]"), { autoAlpha: 0, scale: 0.96 }, { autoAlpha: 1, scale: 1, duration: 0.08 }, 0.13)
            .fromTo(q("[data-door-scene]"), { clipPath: archClosed }, { clipPath: archSmall, duration: 0.12, ease: "power2.out" }, 0.18)

            // Push through the arch.
            .to(q("[data-door-scene]"), { clipPath: archFull, duration: 0.2, ease: "power2.inOut" }, 0.31)
            .to(q("[data-arch]"), { scale: 1.9, autoAlpha: 0, duration: 0.16, ease: "power2.in" }, 0.31)
            .to(q("[data-street-img]"), { scale: 2.1, duration: 0.2, ease: "power2.in" }, 0.31)
            .fromTo(q("[data-door-zoom]"), { scale: 1.4 }, { scale: 1, duration: 0.24, ease: "power2.out" }, 0.3)
            .set(q("[data-street]"), { autoAlpha: 0 }, 0.52)

            // The front doors open in 3D, revealing the living room.
            .to(q("[data-door-left]"), { rotateY: -82, xPercent: -6, duration: 0.24, ease: "power2.inOut" }, 0.55)
            .to(q("[data-door-right]"), { rotateY: 82, xPercent: 6, duration: 0.24, ease: "power2.inOut" }, 0.55)
            .to(q("[data-door-shade]"), { opacity: 0.7, duration: 0.24 }, 0.55)
            .fromTo(q("[data-living-img]"), { scale: 1.32 }, { scale: 1.08, duration: 0.26, ease: "power1.out" }, 0.55)
            .set(q("[data-door-scene]"), { autoAlpha: 0 }, 0.8);
        }

        // Warm light-up: shade lifts, amber light blooms, a soft "chandelier" glow.
        tl.fromTo(q("[data-living-shade]"), { opacity: 0.82 }, { opacity: 0.38, duration: 0.2 }, 0.62)
          .fromTo(q("[data-warm]"), { opacity: 0 }, { opacity: 1, duration: 0.18 }, 0.76)
          .fromTo(q("[data-glow]"), { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.2 }, 0.76)
          .to(q("[data-living-img]"), { scale: 1, duration: 0.2 }, 0.8)
          .fromTo(q("[data-tour]"),
            { autoAlpha: 0, y: isMobile ? 0 : 90, scale: isMobile ? 1.08 : 0.97 },
            { autoAlpha: 1, y: 0, scale: 1, duration: 0.16, ease: "power2.out" }, 0.66)

          // Final headline and buttons.
          .fromTo(q("[data-final-eyebrow]"), { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.06 }, 0.82)
          .fromTo(q("[data-line]"), { y: 0, yPercent: 110 }, { y: 0, yPercent: 0, duration: 0.08, stagger: 0.025, ease: "power3.out" }, 0.84)
          .fromTo(q("[data-cta]"), { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.06, stagger: 0.02 }, 0.9)
          .to({}, { duration: 0.04 }); // short hold at the end
      });

      return () => {
        stopIntro();
        mm.revert();
      };
    },
    { scope: section, dependencies: [useFrames] },
  );

  const go = (href: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    scrollToTarget(href);
  };

  return (
    <section
      ref={section}
      id="top"
      aria-label="Arrival"
      className="relative h-[380svh] motion-reduce:h-svh md:h-[440svh]"
    >
      <div className="sticky top-0 h-svh w-full overflow-hidden bg-espresso">
        {/* ---------- LAYER 3 (back): living room ---------- */}
        <div className="absolute inset-0">
          {frames ? (
            <HeroFrameSequence frames={frames} trigger={section} />
          ) : (
            <div data-living-img className="absolute inset-0 will-change-transform" style={{ transform: "scale(1.32)" }}>
              <SafeImage src={hero.scenes.living} alt="The living room at Elicris Apartment" fill loading="eager" sizes="100vw" quality={75} className="object-cover" />
            </div>
          )}
          {/* Walkthrough video: full screen on phones, an arched window on desktop */}
          {hero.tour && (
            <div
              data-tour
              className="invisible absolute inset-0 overflow-hidden opacity-0 md:inset-x-0 md:top-[9svh] md:bottom-auto md:mx-auto md:h-[82svh] md:w-[calc(82svh*0.5625)] md:rounded-t-[999px] md:border md:border-brass-light/50 md:shadow-[0_30px_120px_-20px_rgba(0,0,0,0.9)]"
            >
              <video
                ref={tourVideo}
                muted
                loop
                playsInline
                preload="none"
                poster={withBase(hero.tour.poster)}
                aria-label="A walk through the apartment"
                className="h-full w-full object-cover"
              >
                <source src={withBase(hero.tour.src)} type="video/mp4" />
              </video>
            </div>
          )}
          <div data-living-shade className="absolute inset-0 bg-espresso" style={{ opacity: frames ? 0.3 : 0.82 }} />
          <div
            data-warm
            className="absolute inset-0 opacity-0 mix-blend-soft-light"
            style={{ background: "radial-gradient(120% 90% at 50% 25%, #ffb86b 0%, #c77a2e 35%, transparent 75%)" }}
          />
          <div
            data-glow
            className="absolute top-[-20%] left-1/2 h-[80vh] w-[80vh] -translate-x-1/2 rounded-full opacity-0"
            style={{ background: "radial-gradient(circle, rgba(255,214,150,0.38) 0%, rgba(255,190,110,0.12) 40%, transparent 70%)" }}
          />
        </div>

        {!frames && (
          <>
            {/* ---------- LAYER 1: the street ---------- */}
            <div data-street className="absolute inset-0">
              <div data-street-img className="absolute inset-0 will-change-transform">
                <SafeImage src={hero.scenes.street} alt={`Elicris Apartment, ${brand.area}`} fill preload sizes="100vw" quality={75} className="object-cover" />
              </div>
              <div className="absolute inset-0 bg-gradient-to-b from-espresso/70 via-espresso/45 to-espresso/80" />
            </div>

            {/* ---------- LAYER 2: front door (inside an arch-shaped mask) ---------- */}
            <div
              data-door-scene
              className="absolute inset-0"
              style={{ clipPath: "inset(86% 38% 14% 38% round 20vw 20vw 0vw 0vw)", perspective: "1600px" }}
            >
              <div data-door-zoom className="absolute inset-0 will-change-transform" style={{ transformStyle: "preserve-3d" }}>
                {(["left", "right"] as const).map((side) => (
                  <div
                    key={side}
                    {...{ [`data-door-${side}`]: "" }}
                    className={`absolute inset-y-0 w-1/2 overflow-hidden will-change-transform ${side === "left" ? "left-0 origin-left" : "right-0 origin-right"}`}
                    style={{ backfaceVisibility: "hidden" }}
                  >
                    <div className={`absolute inset-y-0 w-[200%] ${side === "left" ? "left-0" : "right-0"}`}>
                      <SafeImage src={hero.scenes.door} alt="" fill loading="eager" sizes="100vw" quality={75} className="object-cover" />
                    </div>
                    <div data-door-shade className="absolute inset-0 bg-espresso opacity-0" />
                    {/* the door's edge catches the light */}
                    <div className={`absolute inset-y-0 w-px bg-brass/60 ${side === "left" ? "right-0" : "left-0"}`} />
                  </div>
                ))}
              </div>
            </div>

            {/* The golden archway outline (the Elicris monogram's doorway). */}
            <div
              data-arch
              className="pointer-events-none absolute top-[30%] right-[22%] bottom-[16%] left-[22%] rounded-t-[40vw] border border-b-0 border-brass-light/80 opacity-0 shadow-[0_0_60px_rgba(217,170,118,0.25)] md:top-[26%] md:right-[38%] md:bottom-[14%] md:left-[38%] md:rounded-t-[20vw]"
            />

            {/* ---------- LAYER 0 (front): the gate ---------- */}
            <div data-gate className="pointer-events-none absolute inset-0 will-change-transform">
              {(["left", "right"] as const).map((side) => (
                <div
                  key={side}
                  {...{ [`data-gate-${side}`]: "" }}
                  className={`absolute inset-y-0 w-1/2 ${side === "left" ? "left-0" : "right-0"}`}
                >
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        "repeating-linear-gradient(90deg, transparent 0 calc(min(9vw,64px) - 5px), rgba(217,170,118,0.35) calc(min(9vw,64px) - 5px) calc(min(9vw,64px) - 4px), #140904 calc(min(9vw,64px) - 4px) min(9vw,64px))",
                    }}
                  />
                  <div className="absolute inset-x-0 top-[14%] h-[6px] bg-[#140904] shadow-[0_1px_0_rgba(217,170,118,0.35)]" />
                  <div className="absolute inset-x-0 bottom-[10%] h-[6px] bg-[#140904] shadow-[0_-1px_0_rgba(217,170,118,0.35)]" />
                  <div className={`absolute inset-y-0 w-[10px] bg-[#140904] ${side === "left" ? "right-0" : "left-0"}`} />
                </div>
              ))}
            </div>
          </>
        )}

        {/* Edge shading keeps text readable over any photo */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_45%,transparent_40%,rgba(26,13,5,0.75)_100%)]" />

        {/* ---------- TEXT: opening ---------- */}
        <div data-intro className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <p data-intro-item className="eyebrow mb-6">
            {brand.area} <span className="text-ivory-dim">·</span> {brand.city}
          </p>
          <h1 className="display text-[15vw] uppercase leading-[0.9] md:text-[9.5vw]">
            <span data-intro-item className="block">Elicris</span>
            <span data-intro-item className="block text-[0.42em] tracking-[0.42em] text-ivory-dim">
              Apartment
            </span>
          </h1>
        </div>

        <div data-hint className="absolute inset-x-0 bottom-8 flex flex-col items-center gap-3 text-ivory-dim motion-reduce:hidden">
          <span data-intro-item className="eyebrow !text-ivory-dim">{hero.scrollHint}</span>
          <span data-intro-item className="relative block h-12 w-px overflow-hidden bg-ivory/15">
            <span className="absolute inset-x-0 top-0 h-1/2 animate-[scrollcue_2.2s_cubic-bezier(0.76,0,0.24,1)_infinite] bg-brass" />
          </span>
        </div>

        {/* ---------- TEXT: arrival ---------- */}
        <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <p data-final-eyebrow className="eyebrow invisible mb-6 opacity-0">{hero.eyebrow}</p>
          <h2 className="display text-[10.5vw] leading-[0.98] md:text-[7vw]">
            {lines(hero.headline).map((line, i) => (
              <span key={i} className="block overflow-hidden pb-[0.08em]">
                <span data-line className="block" style={{ transform: "translateY(110%)" }}>
                  <Emphasis text={line} word={hero.headlineEmphasis} />
                </span>
              </span>
            ))}
          </h2>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <a data-cta href={hero.primaryCta.href} onClick={go(hero.primaryCta.href)} className="btn-primary invisible opacity-0">
              {hero.primaryCta.label}
            </a>
            <a data-cta href={hero.secondaryCta.href} onClick={go(hero.secondaryCta.href)} className="btn-line invisible opacity-0">
              {hero.secondaryCta.label}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
