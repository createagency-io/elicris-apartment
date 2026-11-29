"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { onIntroDone } from "@/lib/intro";
import { brand, whatsappLink } from "@/data/site";

/** Floating WhatsApp button, bottom-right on every screen. */
export function WhatsAppButton() {
  const ref = useRef<HTMLAnchorElement>(null);

  useGSAP(() => {
    gsap.set(ref.current, { autoAlpha: 0, scale: 0.6 });
    return onIntroDone(() => {
      gsap.to(ref.current, { autoAlpha: 1, scale: 1, duration: 1, delay: 1.4, ease: "back.out(1.6)" });
    });
  });

  return (
    <a
      ref={ref}
      href={whatsappLink(brand.whatsappGreeting)}
      target="_blank"
      rel="noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="group fixed right-4 bottom-4 z-[50] flex h-14 w-14 items-center justify-center rounded-full border border-brass/60 bg-espresso/85 text-brass-light shadow-[0_10px_40px_-10px_rgba(0,0,0,0.8)] backdrop-blur-md transition-colors duration-500 hover:bg-brass hover:text-espresso sm:right-8 sm:bottom-8"
    >
      <span
        className="absolute inset-0 rounded-full border border-brass/50 motion-reduce:hidden"
        style={{ animation: "wa-pulse 2.8s cubic-bezier(0.22,1,0.36,1) infinite" }}
      />
      <svg viewBox="0 0 32 32" className="h-6 w-6" fill="currentColor" aria-hidden="true">
        <path d="M16.04 4C9.4 4 4 9.38 4 16c0 2.12.56 4.18 1.62 6L4 28l6.18-1.6A12 12 0 0 0 16.04 28C22.68 28 28 22.62 28 16S22.68 4 16.04 4Zm0 21.9c-1.8 0-3.56-.48-5.1-1.4l-.36-.22-3.66.96.98-3.56-.24-.38A9.86 9.86 0 0 1 6.1 16c0-5.46 4.46-9.9 9.94-9.9 5.46 0 9.86 4.44 9.86 9.9 0 5.46-4.4 9.9-9.86 9.9Zm5.44-7.4c-.3-.14-1.76-.86-2.04-.96-.28-.1-.48-.14-.68.16-.2.3-.78.96-.96 1.16-.18.2-.36.22-.66.08-.3-.16-1.26-.46-2.4-1.48-.88-.78-1.48-1.76-1.66-2.06-.18-.3-.02-.46.14-.6.12-.14.3-.36.44-.54.16-.18.2-.3.3-.5.1-.2.06-.38-.02-.54-.08-.14-.68-1.62-.92-2.22-.24-.58-.5-.5-.68-.5h-.58c-.2 0-.52.08-.8.38-.28.3-1.04 1.02-1.04 2.5s1.08 2.9 1.22 3.1c.16.2 2.12 3.24 5.14 4.54.72.3 1.28.5 1.72.64.72.22 1.38.2 1.9.12.58-.08 1.76-.72 2.02-1.42.24-.7.24-1.3.16-1.42-.06-.12-.26-.2-.56-.34Z" />
      </svg>
    </a>
  );
}
