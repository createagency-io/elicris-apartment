"use client";

/**
 * One place to import GSAP from, so plugins are registered exactly once.
 *   import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
 */
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
  gsap.defaults({ ease: "power3.out", duration: 1 });
  // Stops the page "jumping" when the mobile address bar shows/hides.
  ScrollTrigger.config({ ignoreMobileResize: true });
}

/** The site's signature easing: slow start, slow end. */
export const EASE_LUX = "expo.inOut";

/** Media queries shared by every animated section (use with gsap.matchMedia). */
export const MQ = {
  motion: "(prefers-reduced-motion: no-preference)",
  reduce: "(prefers-reduced-motion: reduce)",
  desktop: "(min-width: 768px)",
  mobile: "(max-width: 767px)",
};

export { gsap, ScrollTrigger, useGSAP };
