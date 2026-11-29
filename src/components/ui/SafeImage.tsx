"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";

const FALLBACK = "/images/placeholder.svg";

/**
 * next/image with a graceful fallback: if a photo is missing or a
 * placeholder link breaks, a branded espresso card is shown instead of a
 * broken-image icon.
 */
export function SafeImage({ src, alt, ...props }: ImageProps) {
  const [failed, setFailed] = useState(false);
  return (
    <Image
      {...props}
      src={failed ? FALLBACK : src}
      alt={alt}
      unoptimized={failed || props.unoptimized}
      onError={() => setFailed(true)}
    />
  );
}
