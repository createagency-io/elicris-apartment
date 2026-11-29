"use client";

import { forwardRef, useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import type { Apartment } from "@/data/site";
import { SafeImage } from "@/components/ui/SafeImage";
import { Price } from "@/components/ui/Price";

export function bedroomsLabel(a: Apartment) {
  return a.bedrooms === 0 ? "Studio" : `${a.bedrooms} bedroom${a.bedrooms > 1 ? "s" : ""}`;
}

type Props = {
  apartment: Apartment;
  index: number;
  onOpen: (el: HTMLElement) => void;
  onBook: () => void;
};

/**
 * A tall apartment card that tilts in 3D toward the mouse.
 * (On phones the parent section drives the tilt from the gyroscope.)
 */
export const ApartmentCard = forwardRef<HTMLDivElement, Props>(function ApartmentCard(
  { apartment: a, index, onOpen, onBook },
  ref,
) {
  const tilt = useRef<HTMLDivElement>(null);
  const movers = useRef<{ rx: gsap.QuickToFunc; ry: gsap.QuickToFunc } | null>(null);

  useGSAP(() => {
    movers.current = {
      rx: gsap.quickTo(tilt.current, "rotationX", { duration: 0.8, ease: "power3.out" }),
      ry: gsap.quickTo(tilt.current, "rotationY", { duration: 0.8, ease: "power3.out" }),
    };
  });

  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || !tilt.current || !movers.current) return;
    const r = tilt.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width; // 0..1
    const y = (e.clientY - r.top) / r.height;
    movers.current.ry((x - 0.5) * 14);
    movers.current.rx((0.5 - y) * 10);
    tilt.current.style.setProperty("--mx", `${x * 100}%`);
    tilt.current.style.setProperty("--my", `${y * 100}%`);
  };

  const onLeave = () => {
    movers.current?.rx(0);
    movers.current?.ry(0);
  };

  return (
    <div
      ref={ref}
      data-card={a.id}
      className="relative h-[66svh] max-h-[680px] min-h-[440px] w-[80vw] shrink-0 sm:w-[44vw] lg:w-[29vw]"
      style={{ perspective: "1200px" }}
    >
      <div
        ref={tilt}
        data-tilt
        role="button"
        tabIndex={0}
        aria-label={`View ${a.name}`}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        onClick={(e) => onOpen(e.currentTarget as HTMLElement)}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen(e.currentTarget as HTMLElement))}
        className="group relative h-full w-full cursor-pointer overflow-hidden rounded-[2px] bg-umber will-change-transform"
        style={{ transformStyle: "preserve-3d" }}
      >
        {/* Photo, slightly wider than the card so it can drift (parallax) */}
        <div data-card-img className="absolute inset-y-0 -left-[10%] w-[120%]">
          <SafeImage
            src={a.image}
            alt={a.name}
            fill
            sizes="(min-width:1024px) 35vw, (min-width:640px) 55vw, 95vw"
            quality={75}
            className="object-cover transition-transform duration-[1600ms] ease-[var(--ease-out-lux)] group-hover:scale-[1.04]"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-espresso from-15% via-espresso/80 via-40% to-transparent to-75%" />

        {/* Light sheen that follows the mouse */}
        <div
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-700 group-hover:opacity-100"
          style={{ background: "radial-gradient(500px circle at var(--mx,50%) var(--my,30%), rgba(255,225,170,0.16), transparent 45%)" }}
        />
        <div className="pointer-events-none absolute inset-3 border border-ivory/10 transition-colors duration-700 group-hover:border-brass/40" />

        <div className="absolute inset-x-0 top-0 flex justify-between p-6 sm:p-7" style={{ transform: "translateZ(30px)" }}>
          <span className="eyebrow !text-ivory-dim">{String(index + 1).padStart(2, "0")}</span>
          <span className="eyebrow">{bedroomsLabel(a)}</span>
        </div>

        <div className="absolute inset-x-0 bottom-0 p-6 sm:p-7" style={{ transform: "translateZ(50px)" }}>
          <h3 className="display text-[2.6rem] leading-[0.95] sm:text-5xl">{a.name}</h3>
          <p className="mt-3 text-sm text-ivory-dim">
            Sleeps {a.sleeps} guests <span className="text-brass">·</span> {a.sizeSqm} m²
          </p>
          <div className="rule my-5 opacity-30" />
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
            <p className="text-sm text-ivory-dim">
              from <Price amount={a.priceFrom} className="font-serif text-2xl text-ivory" /> / night
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onBook();
              }}
              className="btn-line shrink-0 !px-4 !py-2.5 !text-[0.6rem]"
            >
              Check availability
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});
