"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { gsap, useGSAP, MQ } from "@/lib/gsap";
import { lines, isTouchDevice } from "@/lib/format";
import { goToBooking } from "@/lib/booking";
import { apartments, apartmentsIntro, type Apartment } from "@/data/site";
import { ApartmentCard } from "./ApartmentCard";
import { ApartmentDetail } from "./ApartmentDetail";

type IOSOrientation = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<"granted" | "denied"> };

/**
 * 3. THE APARTMENTS
 * The section pins and the row of cards slides sideways as you scroll down.
 * Cards tilt toward the mouse (desktop) or with the phone's gyroscope (mobile).
 * Clicking a card expands it into a full-screen detail view.
 */
export function Apartments() {
  const root = useRef<HTMLElement>(null);
  const cardEls = useRef<Map<string, HTMLDivElement>>(new Map());
  const [open, setOpen] = useState<Apartment | null>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MQ.motion, () => {
        const track = root.current!.querySelector<HTMLElement>("[data-track]")!;
        const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);

        const slide = gsap.to(track, {
          x: () => -distance(),
          ease: "none",
          scrollTrigger: {
            trigger: root.current,
            start: "top top",
            end: () => `+=${distance()}`,
            pin: true,
            scrub: 0.8,
            invalidateOnRefresh: true,
            anticipatePin: 1,
          },
        });

        gsap.to("[data-progress]", {
          scaleX: 1,
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "top top", end: () => `+=${distance()}`, scrub: true },
        });

        // Each photo drifts inside its card while the row moves (parallax).
        gsap.utils.toArray<HTMLElement>("[data-card-img]").forEach((img) => {
          gsap.fromTo(
            img,
            { xPercent: 6 },
            {
              xPercent: -6,
              ease: "none",
              scrollTrigger: { trigger: img.parentElement, containerAnimation: slide, start: "left right", end: "right left", scrub: true },
            },
          );
        });

        gsap.from("[data-intro-reveal]", {
          autoAlpha: 0,
          y: 40,
          stagger: 0.1,
          duration: 1.4,
          ease: "expo.out",
          scrollTrigger: { trigger: root.current, start: "top 65%" },
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  // Gyroscope tilt on phones. Android works straight away; iOS asks for
  // permission on the first tap inside this section.
  useEffect(() => {
    if (!isTouchDevice() || typeof DeviceOrientationEvent === "undefined") return;
    if (window.matchMedia(MQ.reduce).matches) return;
    const section = root.current;
    if (!section) return;

    const tilts = () => section.querySelectorAll<HTMLElement>("[data-tilt]");
    let base: { beta: number; gamma: number } | null = null;
    let inView = false;
    let frame = 0;

    const onOrient = (e: DeviceOrientationEvent) => {
      if (!inView || e.beta == null || e.gamma == null) return;
      base ??= { beta: e.beta, gamma: e.gamma };
      const ry = gsap.utils.clamp(-9, 9, (e.gamma - base.gamma) * 0.4);
      const rx = gsap.utils.clamp(-7, 7, (base.beta - e.beta) * 0.3);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() =>
        gsap.to(tilts(), { rotationX: rx, rotationY: ry, duration: 0.8, ease: "power3.out", overwrite: "auto" }),
      );
    };

    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (!inView) base = null; // re-centre next time
    });
    io.observe(section);

    const start = () => window.addEventListener("deviceorientation", onOrient);
    const Orientation = DeviceOrientationEvent as IOSOrientation;
    let askOnTap: (() => void) | null = null;
    if (typeof Orientation.requestPermission === "function") {
      askOnTap = () => {
        Orientation.requestPermission?.().then((r) => r === "granted" && start()).catch(() => {});
        section.removeEventListener("touchend", askOnTap!);
      };
      section.addEventListener("touchend", askOnTap, { once: true });
    } else {
      start();
    }

    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("deviceorientation", onOrient);
      if (askOnTap) section.removeEventListener("touchend", askOnTap);
    };
  }, []);

  const getOriginRect = useCallback(() => {
    if (!open) return null;
    return cardEls.current.get(open.id)?.querySelector("[data-tilt]")?.getBoundingClientRect() ?? null;
  }, [open]);

  return (
    <section ref={root} id="apartments" aria-label="The apartments" className="theme-light relative overflow-hidden bg-espresso">
      <div className="flex min-h-svh flex-col justify-center py-24 motion-reduce:min-h-0">
        <div
          data-track
          className="flex items-center gap-5 px-5 will-change-transform sm:gap-8 sm:px-10 motion-reduce:snap-x motion-reduce:snap-mandatory motion-reduce:overflow-x-auto"
        >
          {/* Intro panel */}
          <div className="flex w-[80vw] shrink-0 flex-col justify-center pr-4 sm:w-[44vw] lg:w-[34vw] lg:pr-16">
            <p data-intro-reveal className="eyebrow">{apartmentsIntro.eyebrow}</p>
            <h2 data-intro-reveal className="display mt-6 text-[16vw] sm:text-[9vw] lg:text-[6.5vw]">
              {lines(apartmentsIntro.title).map((l, i) => (
                <span key={i} className={`block ${i === 1 ? "italic text-brass-light" : ""}`}>
                  {l}
                </span>
              ))}
            </h2>
            <p data-intro-reveal className="mt-8 max-w-sm leading-relaxed text-ivory-dim">{apartmentsIntro.body}</p>
            <p data-intro-reveal className="eyebrow mt-10 flex items-center gap-4 !text-stone motion-reduce:hidden">
              Scroll <span className="h-px w-12 bg-brass" />
            </p>
          </div>

          {apartments.map((a, i) => (
            <div key={a.id} className="motion-reduce:snap-center">
              <ApartmentCard
                ref={(el) => {
                  if (el) cardEls.current.set(a.id, el);
                  else cardEls.current.delete(a.id);
                }}
                apartment={a}
                index={i}
                onOpen={() => setOpen(a)}
                onBook={() => goToBooking(a.id)}
              />
            </div>
          ))}
          <div className="w-[6vw] shrink-0" aria-hidden="true" />
        </div>

        <div className="mx-5 mt-10 h-px bg-ivory/10 sm:mx-10 motion-reduce:hidden">
          <div data-progress className="h-full origin-left scale-x-0 bg-brass" />
        </div>
      </div>

      {open &&
        createPortal(
        <ApartmentDetail
          key={open.id}
          apartment={open}
          getOriginRect={getOriginRect}
          onClose={() => setOpen(null)}
          onBook={() => {
            const id = open.id;
            setOpen(null);
            setTimeout(() => goToBooking(id), 60);
          }}
        />,
          document.body,
        )}
    </section>
  );
}
