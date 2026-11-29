/** ₦120,000 */
export const naira = (amount: number) => `₦${amount.toLocaleString("en-NG")}`;

/** Turns "A\nB" content strings into line arrays for line-by-line reveals. */
export const lines = (text: string) => text.split("\n");

/** Cheap mobile check for choosing lighter effects. Client-only. */
export const isTouchDevice = () =>
  typeof window !== "undefined" && window.matchMedia("(hover: none), (pointer: coarse)").matches;

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Next.js image-optimiser URL, used for WebGL textures so they arrive as compressed AVIF/WebP. */
export const optimisedSrc = (src: string, width = 1200, quality = 75) =>
  `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=${quality}`;
