"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";
import { withBase } from "@/lib/paths";

const FALLBACK = "/images/placeholder.svg";

/**
 * next/image with two extras:
 * 1. Local photos ("/images/…") get the GitHub Pages folder prefix and are
 *    served as-is (static hosting can't resize them).
 * 2. If a photo is missing or a link breaks, a branded espresso card is
 *    shown instead of a broken-image icon.
 */
export function SafeImage({ src, alt, ...props }: ImageProps) {
  const [failed, setFailed] = useState(false);
  const current = failed ? FALLBACK : src;
  const isLocal = typeof current === "string" && current.startsWith("/");
  return (
    <Image
      {...props}
      src={typeof current === "string" ? withBase(current) : current}
      alt={alt}
      unoptimized={isLocal || props.unoptimized}
      onError={() => setFailed(true)}
    />
  );
}
