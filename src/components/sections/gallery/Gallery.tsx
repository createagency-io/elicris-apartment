"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { gsap, useGSAP, MQ } from "@/lib/gsap";
import { gallery, galleryIntro } from "@/data/site";
import { SafeImage } from "@/components/ui/SafeImage";
import { withBase } from "@/lib/paths";
import type { RingMotion } from "./GalleryRing";

// three.js is heavy, so it's only downloaded when this section is near.
const GalleryRing = dynamic(() => import("./GalleryRing"), { ssr: false });

function supportsWebGL() {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * 7. GALLERY
 * A curved WebGL ring of photos/videos. Scrolling turns the ring (the
 * section pins while you do); you can also drag it. Images bend with speed.
 * Fallback (reduced motion / no WebGL): a swipeable row of photos.
 */
export function Gallery() {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const motion = useRef<RingMotion>({ target: 0 });
  const scrollAngle = useRef(0);
  const dragAngle = useRef(0);
  const [mode, setMode] = useState<"pending" | "webgl" | "fallback">("pending");
  const [near, setNear] = useState(false);
  const [visible, setVisible] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  // Decide once on the client whether to use WebGL.
  useEffect(() => {
    const reduce = window.matchMedia(MQ.reduce).matches;
    const next = !reduce && supportsWebGL() ? "webgl" : "fallback";
    const id = requestAnimationFrame(() => setMode(next));
    return () => cancelAnimationFrame(id);
  }, []);

  // Load the 3D chunk when within ~1.5 screens; only render frames while visible.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const nearIO = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "150% 0px" });
    const visIO = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    nearIO.observe(el);
    visIO.observe(el);
    return () => {
      nearIO.disconnect();
      visIO.disconnect();
    };
  }, []);

  useGSAP(
    () => {
      // Decided synchronously (not from `mode` state) so this pin is created in
      // page order with the other sections' ScrollTriggers.
      if (window.matchMedia(MQ.reduce).matches || !supportsWebGL()) return;
      const step = (Math.PI * 2) / gallery.length;
      gsap.timeline({
        scrollTrigger: {
          trigger: root.current,
          start: "top top",
          end: "+=220%",
          pin: true,
          scrub: true,
          anticipatePin: 1,
          onUpdate: (self) => {
            scrollAngle.current = self.progress * step * (gallery.length - 1);
            motion.current.target = scrollAngle.current + dragAngle.current;
          },
        },
      });
      gsap.from("[data-gal-head]", {
        autoAlpha: 0,
        y: 30,
        stagger: 0.08,
        duration: 1.2,
        ease: "expo.out",
        scrollTrigger: { trigger: root.current, start: "top 70%" },
      });
    },
    { scope: root },
  );

  // Drag to spin. touch-action: pan-y keeps vertical page scrolling on phones.
  const drag = useRef<{ x: number; start: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, start: dragAngle.current };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current || !stage.current) return;
    const dx = e.clientX - drag.current.x;
    dragAngle.current = drag.current.start - (dx / stage.current.clientWidth) * 2.2;
    motion.current.target = scrollAngle.current + dragAngle.current;
  };
  const onPointerUp = () => {
    if (!drag.current) return;
    drag.current = null;
    // Snap so an image sits nicely in front.
    const step = (Math.PI * 2) / gallery.length;
    const snapped = Math.round(motion.current.target / step) * step;
    dragAngle.current += snapped - motion.current.target;
    motion.current.target = snapped;
  };

  const current = gallery[activeIndex];

  return (
    <section ref={root} id="gallery" aria-label={galleryIntro.title} className="theme-light relative h-svh overflow-hidden bg-espresso">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-end justify-between px-5 pt-24 sm:px-10">
        <div>
          <p data-gal-head className="eyebrow">{galleryIntro.eyebrow}</p>
          <h2 data-gal-head className="display mt-4 text-[13vw] sm:text-7xl lg:text-8xl">{galleryIntro.title}</h2>
        </div>
        {mode === "webgl" && (
          <p data-gal-head className="eyebrow hidden items-center gap-3 !text-stone sm:flex">
            <span className="h-px w-10 bg-brass" /> {galleryIntro.hint}
          </p>
        )}
      </div>

      {mode === "webgl" && (
        <>
          <div
            ref={stage}
            className="absolute inset-0 cursor-grab touch-pan-y active:cursor-grabbing"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            {near && (
              <GalleryRing items={gallery} motion={motion} active={visible} onActiveChange={setActiveIndex} />
            )}
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-10 z-10 flex items-end justify-between px-5 sm:px-10">
            <p className="font-serif text-2xl italic text-ivory-dim sm:text-3xl" aria-live="polite">
              {current?.title}
            </p>
            <p className="font-serif text-ivory-dim tabular-nums">
              {String(activeIndex + 1).padStart(2, "0")} <span className="text-stone">/ {String(gallery.length).padStart(2, "0")}</span>
            </p>
          </div>
        </>
      )}

      {mode === "fallback" && (
        <div className="absolute inset-x-0 top-1/2 flex -translate-y-1/3 snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4 sm:px-10">
          {gallery.map((item, i) => (
            <figure key={i} className="relative aspect-[3/2] w-[80vw] shrink-0 snap-center overflow-hidden sm:w-[45vw]">
              {item.type === "video" ? (
                <video src={withBase(item.src)} poster={withBase(item.poster)} muted loop playsInline controls className="h-full w-full object-cover" />
              ) : (
                <SafeImage src={item.src} alt={item.title} fill sizes="(min-width:640px) 45vw, 80vw" className="object-cover" />
              )}
              <figcaption className="absolute bottom-3 left-4 font-serif text-lg italic">{item.title}</figcaption>
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}
