import { withBase } from "@/lib/paths";
import imageLoader from "@/lib/image-loader";

/** ₦120,000 */
export const naira = (amount: number) => `₦${amount.toLocaleString("en-NG")}`;

/** Turns "A\nB" content strings into line arrays for line-by-line reveals. */
export const lines = (text: string) => text.split("\n");

/** Cheap mobile check for choosing lighter effects. Client-only. */
export const isTouchDevice = () =>
  typeof window !== "undefined" && window.matchMedia("(hover: none), (pointer: coarse)").matches;

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * URL for a WebGL texture: Unsplash placeholders are resized by Unsplash;
 * local photos get the GitHub Pages folder prefix.
 */
export const textureSrc = (src: string, width = 1200, quality = 75) =>
  src.startsWith("/") ? withBase(src) : imageLoader({ src, width, quality });
