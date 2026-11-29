import { reviews, reviewsIntro } from "@/data/site";

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex gap-1 text-caramel" aria-label={`${rating} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, i) => (
        <svg key={i} viewBox="0 0 20 20" className="h-3.5 w-3.5" fill={i < rating ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1" aria-hidden="true">
          <path d="m10 1.8 2.5 5.3 5.7.7-4.2 4 1.1 5.7L10 14.7l-5.1 2.8L6 11.8l-4.2-4 5.7-.7z" />
        </svg>
      ))}
    </div>
  );
}

function Row({ items, reverse, duration }: { items: typeof reviews; reverse?: boolean; duration: string }) {
  // Content is rendered twice so the loop is seamless (the track slides by exactly half).
  const doubled = [...items, ...items];
  return (
    <div className="marquee overflow-hidden motion-reduce:overflow-x-auto">
      <ul
        className={`marquee-track flex w-max gap-5 pr-5 ${reverse ? "reverse" : ""}`}
        style={{ "--marquee-duration": duration } as React.CSSProperties}
      >
        {doubled.map((r, i) => (
          <li
            key={i}
            aria-hidden={i >= items.length}
            className="flex w-[78vw] shrink-0 flex-col justify-between gap-8 border border-chocolate/15 bg-white/55 p-7 sm:w-[400px]"
          >
            <Stars rating={r.rating} />
            <blockquote className="font-serif text-xl leading-snug text-ink sm:text-2xl">“{r.text}”</blockquote>
            <p className="eyebrow !text-ink/60">{r.author}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * 8. GUEST REVIEWS
 * Two slow marquees moving in opposite directions (pure CSS, pauses on hover).
 * ⚠ The review text in src/data/site.ts is PLACEHOLDER. Replace with real reviews.
 */
export function Reviews() {
  const half = Math.ceil(reviews.length / 2);
  return (
    <section aria-label={reviewsIntro.title} className="theme-light theme-cream relative overflow-hidden py-28 md:py-40">
      <div className="mb-14 flex flex-col gap-4 px-5 sm:px-10 md:mb-20 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow">{reviewsIntro.eyebrow}</p>
          <h2 className="display mt-5 text-[13vw] sm:text-7xl lg:text-8xl">{reviewsIntro.title}</h2>
        </div>
        <p className="max-w-xs text-sm text-ink/60">{reviewsIntro.note}</p>
      </div>
      <div className="space-y-5">
        <Row items={reviews.slice(0, half)} duration="70s" />
        <Row items={reviews.slice(half)} duration="85s" reverse />
      </div>
    </section>
  );
}
