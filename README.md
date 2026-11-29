# Elicris Apartment: demo website

A one-page, scroll-driven website for **Elicris Apartment**, serviced apartments at
86 Oduduwa Crescent, Ikeja GRA, Lagos.

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · GSAP + ScrollTrigger · Lenis · Three.js via React Three Fiber + drei

---

## Run it locally

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000. Use your browser's device toolbar to check the phone layout. Most guests will be on a phone.

Other commands:

| Command         | What it does                                                  |
| --------------- | ------------------------------------------------------------- |
| `npm run build` | Builds the finished site into the `out/` folder               |
| `npm run lint`  | Checks the code for mistakes                                  |

---

## Hosting: GitHub Pages

The site is published automatically by GitHub Actions (`.github/workflows/deploy.yml`)
every time you push to `main`.

**One-time setup:** on GitHub open the repo → **Settings → Pages** → under *Build and deployment*,
set **Source** to **GitHub Actions**. After the next push the site is live at
https://createagency-io.github.io/elicris-apartment/ (watch progress in the **Actions** tab).

Things to know:

- GitHub Pages only hosts plain files, so the site is built as a **static export**
  (`output: "export"` in `next.config.ts`). There is no server: images are **not** resized
  automatically, so compress photos before adding them (see [ASSETS.md](ASSETS.md)).
- On github.io the site lives in the `/elicris-apartment/` sub-folder. The workflow handles
  this (`NEXT_PUBLIC_BASE_PATH`), and `SafeImage` / `withBase()` add the prefix to local files.
  Always write photo paths as `/images/...` and never include the folder yourself.
- **Custom domain:** Settings → Pages → *Custom domain*, then add the DNS records GitHub shows.
  The sub-folder disappears automatically on the next deploy.
- GitHub Pages on a **private** repo needs a paid GitHub plan. On the free plan the repo must be public.

---

## Change the content (no coding needed)

**Everything the visitor reads or sees is in one file: [`src/data/site.ts`](src/data/site.ts).**
Text, prices, apartments, rooms, facilities, map places, gallery, reviews and contact details.

Search that file for `⚠ CONFIRM`. Each match is a placeholder the client must confirm:

- [ ] Apartment names, sizes, guest counts and **prices**
- [ ] Facilities list (24/7 power, security, Wi-Fi, housekeeping, parking, airport pickup)
- [ ] Drive times on the neighbourhood map
- [ ] **Reviews**: currently placeholder text. Replace with real reviews (with permission).

### Swap in the client's photos

The site currently uses the client's photos from their old website (elicrishotels.com),
in `public/images/elicris/`. They are small (about 600px wide), so they're a stand-in
until the new photoshoot.

1. Compress the new photo (https://squoosh.app, WebP, under ~400 KB) and put it in `public/images/`.
2. In `src/data/site.ts`, replace e.g. `img("lounge-chandelier")` with `"/images/living-room.webp"`.

If any photo fails to load, a branded fallback (`public/images/placeholder.svg`) is shown instead.
The full list of photos and graphics we need is in [ASSETS.md](ASSETS.md).

### Logo, icon and link preview

- `src/components/ui/Monogram.tsx` holds the Elicris "e", traced from the old site's logo.
  Paste the official SVG path in when the client sends it.
- `src/app/icon.png` + `apple-icon.png`: browser tab / phone home-screen icons.
- `src/app/opengraph-image.jpg`: the 1200×630 picture shown when the link is shared.

### Add a video to the gallery

Add an entry like this to `gallery` in `site.ts` (keep videos short, muted, ~1280px wide, under ~4 MB):

```ts
{ type: "video", src: "/images/walkthrough.mp4", poster: "/images/walkthrough.jpg", title: "Walkthrough" },
```

---

## Upgrade the hero to a real filmed walk-in

The hero currently fakes the walk-in with three layered photos (street → door → living room).
It is built to switch to a scroll-scrubbed **image sequence** from a real video:

1. Film a slow, steady walk from the gate into the living room (a gimbal helps a lot), 5–8 seconds.
2. Export ~150 frames with [ffmpeg](https://ffmpeg.org):

   ```bash
   mkdir -p public/images/arrival && ffmpeg -i walkin.mp4 -vf "fps=20,scale=1600:-2" -c:v libwebp -quality 72 public/images/arrival/frame-%03d.webp
   ```

3. In `src/data/site.ts`, set `hero.frames`:

   ```ts
   frames: { count: 150, path: (i) => `/images/arrival/frame-${String(i).padStart(3, "0")}.webp` },
   ```

The hero then draws the frames on a `<canvas>` (`HeroFrameSequence.tsx`). Text, warm light-up and
buttons stay the same. You can also pass `frames` straight to `<Hero frames={…} />`.

---

## Folder structure

```
src/
├── app/
│   ├── layout.tsx            Fonts (Cormorant Garamond + Inter), page title / SEO
│   ├── page.tsx              The page: lists every section in order
│   └── globals.css           Colours, fonts, buttons (design tokens)
├── data/
│   └── site.ts               ★ ALL CONTENT LIVES HERE
├── lib/
│   ├── gsap.ts               GSAP + ScrollTrigger setup (import GSAP from here)
│   ├── scroll.ts             Smooth-scroll helpers: scrollToTarget(), lockScroll()
│   ├── intro.ts              "Preloader finished" signal
│   ├── booking.ts            Preselects an apartment in the booking form
│   └── format.ts             Small helpers
└── components/
    ├── providers/SmoothScroll.tsx   Lenis smooth scrolling
    ├── Preloader.tsx         0. Monogram draw + counter + doors open
    ├── Header.tsx            Sticky bar: logo, Book Now, menu button
    ├── Menu.tsx              Full-screen ivory menu
    ├── WhatsAppButton.tsx    Floating WhatsApp button
    ├── ui/                   Monogram, SafeImage, Price, icons…
    └── sections/
        ├── hero/             1. The Arrival (walk-in) + image-sequence upgrade
        ├── Statement.tsx     2. Word-by-word reveal
        ├── apartments/       3. Horizontal cards, 3D tilt, detail view
        ├── Inside.tsx        4. Sticky split: rooms
        ├── Facilities.tsx    5. Icons settle from 3D into a grid
        ├── Neighbourhood.tsx 6. Tilted map, pin, routes
        ├── gallery/          7. WebGL ring (lazy-loaded)
        ├── Reviews.tsx       8. Marquee
        ├── Booking.tsx       9. WhatsApp booking form
        └── Footer.tsx        10. Rising wordmark
```

---

## Booking system (in progress)

A full reservation and payment system is being built in phases on **Supabase**
(PostgreSQL + Edge Functions); the website itself stays on GitHub Pages.

- Plan and decisions: [docs/booking-system/01-architecture-assessment.md](docs/booking-system/01-architecture-assessment.md)
- Database and API (Phase 2): [docs/booking-system/02-phase-2-backend.md](docs/booking-system/02-phase-2-backend.md)
- Booking pages (Phase 3) and Cloudflare Pages settings: [docs/booking-system/03-phase-3-booking-ui.md](docs/booking-system/03-phase-3-booking-ui.md)
- Code: `supabase/migrations` (database), `supabase/functions` (API), `tests/db` (tests)
- Run all tests: `npm test` (needs a local PostgreSQL; see the Phase 2 doc)

## Notes for the developer taking over (Jonathan)

- **Deploy:** GitHub Pages via Actions (see "Hosting" above). The build is a static export, so
  server-only Next features (image optimisation, `cacheComponents`, route handlers, server actions)
  are off. `next/image` uses a custom loader (`src/lib/image-loader.ts`) that sends Unsplash URLs to
  Unsplash's own resizer; local images are served unoptimized. If you ever move to Vercel, you can
  remove `output`, `basePath` and the custom loader to get Next's built-in image optimisation back.
- **Booking** has no backend. `Booking.tsx` builds a `wa.me` link with a prefilled message.
- **Animation conventions:** every animated component uses `useGSAP` with `gsap.matchMedia()`, so
  everything is cleaned up on unmount and `prefers-reduced-motion` users get static layouts
  (Lenis is off, pins are off, and the gallery falls back to a swipeable row).
- **Performance:** only transforms, opacity and clip-path are animated. Three.js is code-split and only
  downloads near the gallery, and it renders only while the gallery is on screen, with DPR lowered
  automatically on slow devices (drei `PerformanceMonitor`). Lenis leaves native touch scrolling alone
  on phones.
- **Pinned sections** (Apartments, Neighbourhood, Gallery) must stay in page order in `page.tsx`. If you
  add a pinned section, create its ScrollTrigger on mount (not after a state change).
- This Next.js version has an `AGENTS.md` and bundled docs in `node_modules/next/dist/docs/`. Check
  them for API changes (e.g. `next/image` uses `preload` instead of `priority`).
