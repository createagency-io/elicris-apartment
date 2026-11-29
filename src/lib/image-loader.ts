/**
 * Image loader for the static (GitHub Pages) build, where Next.js can't
 * resize images itself. Set in next.config.ts → images.loaderFile.
 *
 * • Unsplash placeholders: Unsplash resizes and compresses them for us.
 * • Local photos in /public/images are rendered `unoptimized` by SafeImage,
 *   so compress them before adding them (see ASSETS.md).
 */
export default function imageLoader({ src, width, quality }: { src: string; width: number; quality?: number }) {
  if (src.startsWith("https://images.unsplash.com/")) {
    const url = new URL(src);
    url.searchParams.set("w", String(width));
    url.searchParams.set("q", String(quality ?? 75));
    url.searchParams.set("auto", "format"); // AVIF/WebP where the browser supports it
    return url.toString();
  }
  return src;
}
