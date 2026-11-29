"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { onIntroDone } from "@/lib/intro";
import { scrollToTarget } from "@/lib/scroll";
import { brand } from "@/data/site";
import { Monogram } from "@/components/ui/Monogram";
import { Menu } from "@/components/Menu";

/**
 * Sticky top bar: logo, gold "Book Now" button and the menu toggle.
 * It fades in after the preloader and gains a soft dark backdrop once you
 * scroll past the top of the page.
 */
export function Header() {
  const bar = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  // True while the bar sits over a cream (.theme-light) section.
  const [onLight, setOnLight] = useState(false);

  useGSAP(
    () => {
      gsap.set(bar.current, { autoAlpha: 0, y: -16 });
      return onIntroDone(() => {
        gsap.to(bar.current, { autoAlpha: 1, y: 0, duration: 1.2, delay: 0.6, ease: "power3.out" });
      });
    },
    { scope: bar },
  );

  useEffect(() => {
    const lightSections = Array.from(document.querySelectorAll<HTMLElement>(".theme-light"));
    const onScroll = () => {
      setScrolled(window.scrollY > 40);
      const y = 40; // middle of the bar
      setOnLight(
        lightSections.some((el) => {
          const r = el.getBoundingClientRect();
          return r.top <= y && r.bottom >= y;
        }),
      );
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const close = useCallback(() => setOpen(false), []);
  const go = useCallback((href: string) => {
    setOpen(false);
    // Wait one tick so the menu has released its scroll lock first.
    setTimeout(() => scrollToTarget(href), 60);
  }, []);

  return (
    <>
      <header
        ref={bar}
        className={`fixed inset-x-0 top-0 z-[60] transition-colors duration-700 ${open ? "text-espresso" : onLight ? "text-ink" : "text-ivory"}`}
      >
        {/* Soft fade behind the bar once the page has scrolled (no hard edge). */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b to-transparent transition-opacity duration-700 ${
            onLight ? "from-ivory/90 via-ivory/50" : "from-espresso/85 via-espresso/40"
          } ${scrolled && !open ? "opacity-100" : "opacity-0"}`}
        />
        <div className="relative mx-auto flex h-16 items-center justify-between px-5 sm:h-20 sm:px-10">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              go("#top");
            }}
            className="flex items-center gap-3"
            aria-label={`${brand.name}, back to top`}
          >
            <Monogram className="h-9 w-9 text-brass" strokeWidth={1.2} />
            <span className="leading-none">
              <span className="block font-serif text-xl tracking-[0.28em]">{brand.shortName.toUpperCase()}</span>
              <span className="mt-1 block text-[0.55rem] tracking-[0.42em] opacity-70">APARTMENT</span>
            </span>
          </a>

          <div className="flex items-center gap-3 sm:gap-5">
            <a
              href="#book"
              onClick={(e) => {
                e.preventDefault();
                go("#book");
              }}
              className="btn-primary !px-4 !py-2.5 sm:!px-6 sm:!py-3"
            >
              Book Now
            </a>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls="site-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              className="group relative flex h-11 w-11 items-center justify-center"
            >
              <span
                className={`absolute h-px w-7 bg-current transition-transform duration-500 ease-[var(--ease-lux)] ${
                  open ? "rotate-45" : "-translate-y-[5px] group-hover:-translate-y-[7px]"
                }`}
              />
              <span
                className={`absolute h-px bg-current transition-all duration-500 ease-[var(--ease-lux)] ${
                  open ? "w-7 -rotate-45" : "w-5 translate-x-1 translate-y-[5px] group-hover:translate-y-[7px]"
                }`}
              />
            </button>
          </div>
        </div>
      </header>

      <Menu open={open} onNavigate={go} onClose={close} />
    </>
  );
}
