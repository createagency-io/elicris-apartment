/**
 * GitHub Pages serves this site from a sub-folder
 * (https://createagency-io.github.io/elicris-apartment/), so every local file
 * path needs that folder in front of it. The deploy workflow sets
 * NEXT_PUBLIC_BASE_PATH automatically; locally (npm run dev) it's empty.
 * With a custom domain it becomes empty again, so nothing needs changing.
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** "/images/x.jpg" → "/elicris-apartment/images/x.jpg" (remote URLs are left alone). */
export function withBase(src: string) {
  if (!src.startsWith("/") || src.startsWith("//")) return src;
  if (BASE_PATH && src.startsWith(`${BASE_PATH}/`)) return src;
  return `${BASE_PATH}${src}`;
}
