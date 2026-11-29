"use client";

import { useRef } from "react";
import { gsap, useGSAP, MQ } from "@/lib/gsap";
import { lines } from "@/lib/format";
import { insideIntro, rooms } from "@/data/site";
import { SafeImage } from "@/components/ui/SafeImage";

/**
 * 4. INSIDE THE APARTMENT
 * Sticky split layout. As you scroll, the room text swaps on the left and
 * the photo on the right is replaced with an upward clip-path wipe and a
 * slow zoom. (Reduced motion: a simple stacked list.)
 */
export function Inside() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MQ.motion, () => {
        const q = gsap.utils.selector(root);
        const texts = q("[data-room-text]");
        const imgs = q("[data-room-img]");
        const inner = q("[data-room-inner]");
        const tabs = q("[data-room-tab]");
        const counter = q("[data-room-count]")[0];

        gsap.set(texts.slice(1), { autoAlpha: 0, y: 40 });
        gsap.set(imgs.slice(1), { clipPath: "inset(100% 0% 0% 0%)" });
        gsap.set(tabs.slice(1), { opacity: 0.3 });

        const tl = gsap.timeline({
          defaults: { ease: "none" },
          // Counter follows the text swap (each new room lands ~0.3 after its cue).
          onUpdate: () => {
            const t = tl.time();
            let i = 0;
            while (i < rooms.length - 1 && t >= i + 1 - 0.55 + 0.3) i++;
            if (counter) counter.textContent = String(i + 1).padStart(2, "0");
          },
          scrollTrigger: {
            trigger: root.current,
            start: "top top",
            end: "bottom bottom",
            scrub: 0.8,
          },
        });

        tl.fromTo(inner[0], { scale: 1.15 }, { scale: 1, duration: 1 }, 0);
        for (let i = 1; i < rooms.length; i++) {
          const at = i - 0.55;
          tl.to(texts[i - 1], { autoAlpha: 0, y: -40, duration: 0.25, ease: "power2.in" }, at)
            .to(texts[i], { autoAlpha: 1, y: 0, duration: 0.3, ease: "power2.out" }, at + 0.25)
            .to(imgs[i], { clipPath: "inset(0% 0% 0% 0%)", duration: 0.55, ease: "power2.inOut" }, at)
            .fromTo(inner[i], { scale: 1.35 }, { scale: 1, duration: 1.3 }, at)
            .to(tabs[i - 1], { opacity: 0.3, duration: 0.2 }, at + 0.2)
            .to(tabs[i], { opacity: 1, duration: 0.2 }, at + 0.2);
        }
        tl.to({}, { duration: 0.3 }); // hold on the last room
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section ref={root} id="inside" aria-label={insideIntro.eyebrow} className="theme-light theme-cream relative bg-espresso">
      {/* ---------- Animated version ---------- */}
      <div className="relative motion-reduce:hidden" style={{ height: `${rooms.length * 100}svh` }}>
        <div className="sticky top-0 grid h-svh grid-rows-[1fr_auto] gap-5 px-5 pt-20 pb-6 md:grid-cols-[0.85fr_1fr] md:grid-rows-1 md:gap-12 md:px-10 md:py-24">
          {/* Images (right on desktop, top on mobile) */}
          <div className="relative min-h-0 overflow-hidden md:order-2">
            {rooms.map((room, i) => (
              <div key={room.name} data-room-img className="absolute inset-0 overflow-hidden" style={{ zIndex: i }}>
                <div data-room-inner className="absolute inset-0 will-change-transform">
                  <SafeImage src={room.image} alt={`The ${room.name.toLowerCase()}`} fill sizes="(min-width:768px) 55vw, 100vw" quality={75} className="object-cover" />
                </div>
              </div>
            ))}
            <div className="pointer-events-none absolute inset-3 z-10 border border-ivory/15" />
          </div>

          {/* Text (left on desktop, bottom on mobile) */}
          <div className="flex flex-col justify-between md:order-1">
            <div className="flex items-center justify-between">
              <p className="eyebrow">{insideIntro.eyebrow}</p>
              <p className="font-serif text-sm text-ivory-dim tabular-nums">
                <span data-room-count>01</span> / {String(rooms.length).padStart(2, "0")}
              </p>
            </div>

            <div className="relative h-[12.5rem] pr-14 sm:h-[16rem] md:h-[22rem] md:pr-0">
              {rooms.map((room) => (
                <div key={room.name} data-room-text className="absolute inset-x-0 bottom-0 md:top-1/2 md:bottom-auto md:-translate-y-1/2">
                  <h3 className="display text-[11.5vw] sm:text-7xl lg:text-8xl">
                    {lines(room.title).map((l, i) => (
                      <span key={i} className={`block ${i === 1 ? "italic text-brass-light" : ""}`}>
                        {l}
                      </span>
                    ))}
                  </h3>
                  <p className="mt-5 max-w-md text-sm leading-relaxed text-ivory-dim sm:text-base">{room.body}</p>
                </div>
              ))}
            </div>

            <ul className="hidden gap-8 md:flex">
              {rooms.map((room, i) => (
                <li key={room.name} data-room-tab className="eyebrow !text-ivory">
                  <span className="text-brass">{String(i + 1).padStart(2, "0")}</span> {room.name}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* ---------- Reduced-motion version ---------- */}
      <div className="hidden space-y-16 px-5 py-24 motion-reduce:block md:px-10">
        <p className="eyebrow">{insideIntro.eyebrow}</p>
        {rooms.map((room) => (
          <div key={room.name} className="grid gap-6 md:grid-cols-2 md:items-center">
            <div className="relative aspect-[4/3] overflow-hidden">
              <SafeImage src={room.image} alt={`The ${room.name.toLowerCase()}`} fill sizes="(min-width:768px) 50vw, 100vw" className="object-cover" />
            </div>
            <div>
              <h3 className="display text-5xl">{room.title.replace("\n", " ")}</h3>
              <p className="mt-4 text-ivory-dim">{room.body}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
