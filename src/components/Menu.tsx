"use client";

import { useEffect, useRef, useState } from "react";
import { gsap, useGSAP, EASE_LUX } from "@/lib/gsap";
import { lockScroll } from "@/lib/scroll";
import { brand, nav } from "@/data/site";
import { SafeImage } from "@/components/ui/SafeImage";

/**
 * Full-screen ivory menu. Opens with a top-down wipe and staggered links.
 * Hovering a link fades in its photo behind the text.
 */
export function Menu({
  open,
  onNavigate,
  onClose,
}: {
  open: boolean;
  onNavigate: (href: string) => void;
  onClose: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const [active, setActive] = useState<number | null>(null);

  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      tl.current = gsap
        .timeline({ paused: true })
        .set(root.current, { visibility: "visible" })
        .fromTo(
          root.current,
          { clipPath: "inset(0% 0% 100% 0%)" },
          { clipPath: "inset(0% 0% 0% 0%)", duration: 1.1, ease: EASE_LUX },
        )
        .fromTo(
          q("[data-link]"),
          { yPercent: 110, rotate: 2 },
          { yPercent: 0, rotate: 0, duration: 1.1, stagger: 0.06, ease: "expo.out" },
          0.45,
        )
        .fromTo(q("[data-meta]"), { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.8, stagger: 0.06 }, 0.75);
    },
    { scope: root },
  );

  useEffect(() => {
    const t = tl.current;
    if (!t) return;
    if (open) {
      lockScroll(true);
      t.timeScale(1).play();
      const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
      window.addEventListener("keydown", onKey);
      return () => {
        window.removeEventListener("keydown", onKey);
        lockScroll(false);
      };
    }
    // Close a little faster than it opens.
    t.timeScale(1.6).reverse();
  }, [open, onClose]);

  return (
    <div
      ref={root}
      id="site-menu"
      aria-hidden={!open}
      inert={!open}
      className="invisible fixed inset-0 z-[55] overflow-hidden bg-ivory text-espresso"
      onMouseLeave={() => setActive(null)}
    >
      {/* Photos that fade in behind the links */}
      <div className="absolute inset-0">
        {nav.map((item, i) => (
          <div
            key={item.href}
            className={`absolute inset-0 transition-[opacity,transform] duration-[1200ms] ease-[var(--ease-out-lux)] ${
              active === i ? "scale-100 opacity-100" : "scale-105 opacity-0"
            }`}
          >
            <SafeImage src={item.image} alt="" fill sizes="100vw" quality={60} className="object-cover" />
            <div className="absolute inset-0 bg-espresso/55" />
          </div>
        ))}
      </div>

      <div className="relative flex h-full flex-col justify-between px-5 pt-24 pb-8 sm:px-10 sm:pt-28 sm:pb-10">
        <nav aria-label="Main">
          <ul className="space-y-1 sm:space-y-0">
            {nav.map((item, i) => (
              <li key={item.href} className="overflow-hidden">
                <a
                  data-link
                  href={item.href}
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(item.href);
                  }}
                  className={`group inline-flex items-baseline gap-4 font-serif text-[13vw] leading-[1.02] font-light uppercase transition-colors duration-700 sm:text-[7.4vw] lg:text-[6.2vw] ${
                    active === null ? "text-espresso" : active === i ? "text-ivory" : "text-ivory/35"
                  }`}
                >
                  <span className="font-sans text-[0.65rem] tracking-[0.3em] text-brass sm:text-xs">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="transition-transform duration-700 ease-[var(--ease-out-lux)] group-hover:translate-x-3">
                    {item.label}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div
          className={`grid gap-6 text-sm transition-colors duration-700 sm:grid-cols-3 ${
            active === null ? "text-espresso/70" : "text-ivory/80"
          }`}
        >
          <p data-meta>{brand.address}</p>
          <p data-meta>
            <a href={brand.phoneHref} className="hover:text-brass">
              {brand.phoneDisplay}
            </a>
          </p>
          <p data-meta className="sm:text-right">
            <a href={brand.instagramUrl} target="_blank" rel="noreferrer" className="hover:text-brass">
              Instagram {brand.instagramHandle}
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
