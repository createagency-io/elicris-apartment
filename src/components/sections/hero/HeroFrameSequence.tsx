"use client";

import { useEffect, useRef, type RefObject } from "react";
import { ScrollTrigger } from "@/lib/gsap";
import { withBase } from "@/lib/paths";

export type FrameConfig = { count: number; path: (index: number) => string };

/**
 * FUTURE UPGRADE: scroll-scrubbed image sequence (a filmed walk-in).
 *
 * Draws frame N of a pre-exported video onto a <canvas> as the visitor
 * scrolls through `trigger`. Frames are numbered from 1.
 * Enable it by setting `hero.frames` in src/data/site.ts. Nothing else changes.
 *
 * Tips for the frames (see README for the ffmpeg command):
 *   • 120–150 frames, WebP, ~1600px wide (~60–120KB each)
 *   • Shoot slowly and steadily; a gimbal makes a huge difference.
 */
export function HeroFrameSequence({
  frames,
  trigger,
}: {
  frames: FrameConfig;
  trigger: RefObject<HTMLElement | null>;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const section = trigger.current;
    if (!canvas || !section) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const images: HTMLImageElement[] = [];
    let current = 0;
    let raf = 0;

    const draw = (index: number) => {
      // Fall back to the nearest frame that has already loaded.
      let img = images[index];
      for (let i = index; (!img || !img.complete || !img.naturalWidth) && i >= 0; i--) img = images[i];
      if (!img || !img.naturalWidth) return;
      const cw = canvas.width;
      const ch = canvas.height;
      const scale = Math.max(cw / img.naturalWidth, ch / img.naturalHeight); // "object-fit: cover"
      const w = img.naturalWidth * scale;
      const h = img.naturalHeight * scale;
      ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      draw(current);
    };

    // Load the first frame right away, then the rest in the background.
    for (let i = 0; i < frames.count; i++) {
      const img = new Image();
      img.decoding = "async";
      if (i === 0) img.onload = () => draw(0);
      img.src = withBase(frames.path(i + 1));
      images.push(img);
    }

    const st = ScrollTrigger.create({
      trigger: section,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const next = Math.min(frames.count - 1, Math.round(self.progress * (frames.count - 1)));
        if (next === current) return;
        current = next;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => draw(current));
      },
    });

    resize();
    window.addEventListener("resize", resize);
    return () => {
      st.kill();
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [frames, trigger]);

  return <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />;
}
