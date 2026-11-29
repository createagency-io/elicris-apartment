# Booking & Reservation System: Phase 3 (Customer Booking Interface)

## 1. What was implemented

### Booking flow (`/book`)
Four steps in the site's design language:

1. **Apartment**: photo, name, description, nightly price; capacity shown only once confirmed.
2. **Dates & guests**: custom two-month range calendar (one month on phones), guest stepper,
   live availability in online mode, alternatives offered when sold out.
3. **Your details**: full name, email, phone/WhatsApp, optional special requests, with validation.
4. **Summary**: everything to check, price per night × nights, total, and a note that
   taxes/charges/deposit are confirmed before payment.

A sticky summary card follows the guest on desktop. Deep links prefill the flow:
`/book?apartment=two-bedroom&checkIn=2027-02-10&checkOut=2027-02-14&guests=2`.

### Two modes (no live bookings until approved)

| | Request mode (current default) | Online mode |
|---|---|---|
| Final step | Sends a complete booking request on WhatsApp | Places a real hold via the booking API, then opens the private booking page |
| Database writes | None | Hold (PENDING) only; confirmation requires a verified payment (Phase 4) |
| Enabled by | Nothing (default) | `NEXT_PUBLIC_BOOKING_ENABLED=true` + `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` at build time |

**Do not enable online mode** until inventory, capacities and booking rules are approved, the
API is deployed and Phase 4 payments are in place.

### Private booking page (`/booking#ref=…&t=…`)
Shows status (with plain-English explanations), hold countdown, stay details and total. The
reference and secret token sit after `#`, which browsers never send to servers. Refreshes
automatically while a payment is being verified. Payment options are added in Phase 4.

### Entry points (existing site preserved)
- Header **Book Now** → `/book`
- Apartment card / detail **Check availability** → `/book?apartment=…`
- Home booking section: **Continue booking** (carries the chosen dates/guests) plus
  **Ask on WhatsApp** as before
- Floating WhatsApp button unchanged

### Media
The client's new photoshoot and walkthrough video are used as homepage imagery: the hero walk-in
(front door, lounge) ends with the walkthrough video playing (full screen on phones, in an arched
window on desktop; it loads just before it's revealed and pauses off-screen), the statement
background, Inside, the gallery (photos + four short silent clips that only play while facing the
viewer) and the menu. They are deliberately not tied to specific apartment types for the demo.

### Files
`src/app/book/page.tsx`, `src/app/booking/page.tsx`, `src/components/booking/*`,
`src/lib/booking-api.ts`, `src/lib/dates.ts`, `src/lib/booking.ts`, `src/data/site.ts`
(`bookingRules`, `bookingPage`), `src/components/Header.tsx`,
`src/components/sections/Booking.tsx`, `public/images/elicris/*`.

## 2. Tests performed
- Type-check, lint and static production build (both new pages export as static HTML).
- Browser end-to-end on desktop and Pixel 7, served exactly as static hosting serves it:
  header → apartment → dates → guests → details (empty-form validation shown) → summary →
  WhatsApp message content verified; card and home-form deep links verified; no console errors.
- Online mode can only be exercised once the API is deployed against the confirmed schema.

---

## 3. The existing Supabase project (`smrjsusjkabnylrlfvyu`)

The project was created with its own initial schema (`profiles`, `booking_holds`,
`booking_configuration`, `staff_notification_recipients`, …), which differs from the Phase 2
schema in `supabase/migrations/` (fully tested, 45 tests). **Nothing has been changed on that project.**

### Inspection (read-only)
`supabase/inspect/existing-schema.sql` returns the project's structure, constraints, indexes,
triggers, RLS policies, API grants, functions, enums, applied migrations and the seeded
categories/configuration as one JSON document. It reads catalogue data only: no customer data,
no keys, no changes. Run it in **Dashboard → SQL Editor**.

### Decision required after inspection
| Option | What it means | When it's right |
|---|---|---|
| **A. Adapt to the existing schema** | Rewrite the Phase 2 logic (holds, constraints, payment processing, RLS) onto their tables via new migrations | If their schema is already close and others depend on it |
| **B. Replace it with the Phase 2 schema** | One migration removes the empty initial tables and applies the tested schema (keeping the three seeded categories and prices) | If the existing tables hold only seed data and nothing else uses them |

Either way, the change is a proposed migration, reported and approved before it's applied.
The website doesn't change: it only talks to the booking API.

## 4. Hosting note: Cloudflare Pages

The site is a static export, so it runs unchanged on Cloudflare Pages:

| Setting | Value |
|---|---|
| Build command | `npm run build` |
| Output directory | `out` |
| Environment variables | `NODE_VERSION=22`, `NEXT_PUBLIC_SITE_URL=https://<elicris-domain>` (leave `NEXT_PUBLIC_BASE_PATH` unset) |

When online mode is approved, also add the three `NEXT_PUBLIC_*` booking variables, and add the
domain to the booking function's `ALLOWED_ORIGINS`. The GitHub Pages workflow can then be
removed. Note: Cloudflare Pages serves `/book` from `book.html` automatically.

## 5. Outstanding issues
- Supabase schema inspection pending (section 3).
- The booking API isn't deployed yet. Payment functions won't be deployed until secrets are
  configured through Supabase secrets (never in chat or code).
- Bathroom photo still missing; photo-to-apartment-type mapping unconfirmed.
- Official booking number confirmed: +234 805 555 0061 (calls and WhatsApp).

## 6. Decisions needed from the business owner
1. After inspection: Option A or B (section 3).
2. Inventory (units per category), capacities, hold length, min/max nights, check-in/out times,
   cancellation policy and any extra charges.
3. Which apartment type each new photo/video shows.
4. Hosting: confirm the move to Cloudflare Pages and the domain to use.
