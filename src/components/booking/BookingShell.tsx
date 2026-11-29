import Link from "next/link";
import { brand } from "@/data/site";
import { Monogram } from "@/components/ui/Monogram";

/** Simple frame for the booking pages: logo, way back, contact line. */
export function BookingShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-svh bg-espresso">
      <header className="fixed inset-x-0 top-0 z-50 bg-gradient-to-b from-espresso via-espresso/80 to-transparent">
        <div className="flex h-16 items-center justify-between px-5 sm:h-20 sm:px-10">
          <Link href="/" className="flex items-center gap-3" aria-label={`${brand.name} home`}>
            <Monogram className="h-9 w-9 text-brass" strokeWidth={1.2} />
            <span className="leading-none">
              <span className="block font-serif text-xl tracking-[0.28em]">{brand.shortName.toUpperCase()}</span>
              <span className="mt-1 block text-[0.55rem] tracking-[0.42em] opacity-70">APARTMENT</span>
            </span>
          </Link>
          <Link href="/" className="eyebrow !text-ivory-dim transition-colors hover:!text-brass-light">
            ← Back<span className="hidden sm:inline"> to the apartments</span>
          </Link>
        </div>
      </header>
      <main>{children}</main>
      <footer className="border-t border-ivory/10 px-5 py-8 text-xs text-stone sm:px-10">
        <p>
          {brand.name} · {brand.address} ·{" "}
          <a href={brand.phoneHref} className="hover:text-brass-light">{brand.phoneDisplay}</a>
        </p>
      </footer>
    </div>
  );
}
