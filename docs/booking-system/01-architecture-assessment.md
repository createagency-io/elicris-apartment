# Booking & Reservation System: Phase 1 Architecture Assessment

Status: **Option B approved** (website stays on GitHub Pages; backend on Supabase).
Phase 2 is documented in [02-phase-2-backend.md](02-phase-2-backend.md). Other decisions in section 7 are still open.

---

## 1. What was inspected

| Area | Finding |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Animation / 3D | GSAP + ScrollTrigger, Lenis, three.js via React Three Fiber |
| Rendering mode | **Static export** (`output: "export"` in `next.config.ts`). The build produces plain HTML/JS files in `out/` |
| Hosting | **GitHub Pages** via `.github/workflows/deploy.yml` (no server runtime) |
| Backend / API | **None.** No route handlers, server actions, middleware or serverless functions |
| Database | **None** |
| Authentication | **None** |
| Environment variables | Only `NEXT_PUBLIC_BASE_PATH` / `NEXT_PUBLIC_SITE_URL` (public, build-time) |
| Current booking flow | `src/components/sections/Booking.tsx` builds a prefilled WhatsApp message (`wa.me`). Entry points: header "Book Now", hero "Reserve", apartment cards / detail "Check availability", floating WhatsApp button |
| Content source | `src/data/site.ts` (single file for all text, prices, photos) |
| Design system | Tokens in `src/app/globals.css` (dark chocolate, caramel, cream, red CTA `--color-cta`), `.btn-primary`, `.btn-line`, `.eyebrow`, `.display`, `SafeImage`, `Monogram`, `Price` |
| Old website (elicrishotels.com) | WordPress with **WP Hotel Booking** and **VikBooking** plugins installed; `/hotel-checkout/` returns 404 (booking appears inactive) |

### Apartment data: what is verified

| Category | Price / night | Source | Capacity | Units in inventory | Amenities |
|---|---|---|---|---|---|
| Studio | ₦80,000 | elicrishotels.com/apartment | **unverified** | **unknown** | **unverified** |
| One-Bedroom | ₦120,000 | elicrishotels.com/apartment | **unverified** | **unknown** | **unverified** |
| Two-Bedroom | ₦150,000 | elicrishotels.com/apartment | **unverified** | **unknown** | **unverified** |

The demo's sizes, guest counts and feature lists are placeholders (marked `⚠ CONFIRM` in `site.ts`).
**Unit counts are essential**: availability cannot be calculated without knowing how many
apartments of each category exist.

---

## 2. Critical finding: the current hosting cannot run a booking system

GitHub Pages only serves static files. The brief's core requirements all need code that runs on a
**server we control**:

- Paystack secret key and transaction verification (must never reach the browser)
- Receiving Paystack **webhooks**
- A **database** with transactional, concurrency-safe inventory holds
- Admin **authentication** and role-based access
- Server-side PDF generation and email sending

So the backend has to live somewhere other than GitHub Pages. This is the first decision required.

### Options

| | A. Move the site to Vercel (recommended) | B. Keep GitHub Pages + Supabase Edge Functions | C. Own server (VPS) |
|---|---|---|---|
| How | Remove static export; the same Next.js app serves the website **and** the API (route handlers), admin dashboard and webhooks | Website stays static; backend written as separate Supabase Edge Functions (Deno); admin dashboard runs client-side against Supabase with row-level security | Run Next.js on a Linux server with Postgres |
| Code | One codebase, one language, one test suite | Two runtimes; business logic split between browser + edge functions | One codebase |
| Ops effort | Low (managed) | Low–medium | **High** (patching, backups, SSL, uptime) |
| Bonus | Restores Next.js image optimisation | Free tiers go far | Full control |
| Cost (approx.) | Vercel Pro ~$20/mo (Hobby plan is **non-commercial only**) + database | Supabase free → Pro ~$25/mo | ~$10–40/mo + maintenance time |
| Risk | DNS change to Vercel; GitHub Pages workflow retired | Harder to test end-to-end; more moving parts | Most things can go wrong |

**Database (all options):** managed PostgreSQL. Recommended: **Supabase Postgres** (managed backups,
point-in-time recovery on Pro, built-in auth usable for staff logins). Alternative: Neon.
Migrations live in the repo (SQL via Drizzle ORM), never manual changes.

**Recommendation:** **Option A: Vercel + Supabase Postgres**, with Supabase Auth for staff only.

---

## 3. Proposed architecture (Option A)

```
Browser ──► Next.js on Vercel
            ├─ Website (existing sections, unchanged)
            ├─ /book                 customer booking flow (steps 1–5)
            ├─ /booking/[ref]        customer booking page (signed link only)
            ├─ /admin/*              staff dashboard (auth + roles)
            └─ /api/*                server-only:
                 ├─ availability     (rate-limited)
                 ├─ holds            create / release
                 ├─ payments/paystack/initialize
                 ├─ webhooks/paystack   (HMAC-SHA512 signature check)
                 ├─ bank-transfer/claim (reference/evidence → awaiting verification)
                 └─ cron/expire-holds, cron/reminders (Vercel Cron)
                        │
                        ▼
                 PostgreSQL (Supabase) ◄── migrations in repo
                 Paystack API · Email provider · (WhatsApp Cloud API, optional)
```

- **Customers do not need accounts.** Each booking gets an unguessable reference plus a signed,
  expiring access link sent by email. That satisfies "customers only see their own booking"
  without passwords.
- **Staff** sign in (email + password or magic link, 2FA recommended) and have roles:
  `owner`, `manager`, `front_desk`. Payment verification and refunds are restricted to
  `owner`/`manager`.

---

## 4. Data model (summary)

| Table | Purpose / key rules |
|---|---|
| `apartment_categories` | Name, description, price (kobo, integer), capacity, images. Source of truth replaces `site.ts` prices |
| `apartment_units` | Physical apartments (e.g. "Studio 2"). Required for correct availability |
| `customers` | Name, email, phone (minimum needed) |
| `bookings` | Status lifecycle, dates, guests, price snapshot, `hold_expires_at`, allocated `unit_id`, public reference |
| `payments` | One row per attempt: provider, reference (unique), amount, currency, status |
| `payment_events` | Raw webhook/verification events; **unique (provider, event_key)** for idempotency |
| `refunds` | Amount, reason, status, staff member |
| `availability_blocks` | Staff-blocked dates per unit (maintenance, owner use) |
| `notifications` | Outbox: channel, template, recipient, status, retries |
| `audit_logs` | Who did what, when, before/after. Append-only |
| `staff_users` / roles | Linked to Supabase Auth users |

**Double-booking protection (database-level):** a PostgreSQL **exclusion constraint** on
`(unit_id, daterange(check_in, check_out))` for bookings in an active status (holding,
awaiting payment/verification, confirmed) and for `availability_blocks`. Even if two requests
arrive at the same millisecond, Postgres rejects the second one. Holds are created in a single
transaction that first expires stale holds, then allocates a free unit.

**Status lifecycle:**

```
PENDING ─► PAYMENT_INITIATED ─► PAYMENT_VERIFICATION ─► CONFIRMED ─► CHECKED_IN ─► CHECKED_OUT
   │               │                    │                    │
   ▼               ▼                    ▼                    ▼
EXPIRED      PAYMENT_FAILED        PAYMENT_FAILED      CANCELLED ─► REFUND_PENDING ─► REFUNDED
```

Transitions are enforced in one server module (a state machine) and recorded in `audit_logs`.

**Late payment:** if a verified payment arrives after the hold expired, the system tries to
re-allocate a unit in one transaction. If it succeeds, the booking is confirmed. If not, the
booking is flagged `REFUND_PENDING` and staff are alerted. It is never silently confirmed.

---

## 5. Payments

**Paystack (recommended)**
1. Server creates booking hold + `payments` row, calls Paystack *Initialize Transaction*
   with the amount in kobo and our own reference.
2. Customer pays on Paystack (card, **bank transfer**, USSD, bank).
3. Paystack calls our webhook. We check the `x-paystack-signature` HMAC-SHA512 against the raw body.
4. We call Paystack *Verify Transaction* independently, then check amount, currency (NGN),
   reference and booking match, and that the event hasn't already been processed.
5. One database transaction: re-check the hold → `CONFIRMED` → issue confirmation number →
   queue notifications.

The "payment successful" return page only shows status; it never confirms anything.

**Bank transfer**
- *Preferred:* Paystack checkout's built-in **"Pay with Transfer"** channel gives the customer a
  temporary account number and is **verified automatically** through the same webhook.
  (Paystack Dedicated Virtual Accounts are another option, subject to Paystack approval.)
- *Fallback (manual):* the customer transfers to Elicris's own account and submits the transfer
  reference and an optional receipt. The booking waits in `PAYMENT_VERIFICATION` with an extended
  hold until an `owner`/`manager` checks the bank statement and verifies it in the dashboard
  (logged with staff identity). A receipt alone never confirms a booking.

---

## 6. Integration risks

1. **Hosting migration:** GitHub Pages → Vercel requires DNS changes for the custom domain and
   retiring the Pages workflow. Low risk, but must be scheduled.
2. **Other booking channels:** the old site has VikBooking/WP Hotel Booking installed. If Elicris
   also sells on Booking.com, Airbnb, or takes walk-ins/phone bookings, those must be entered into
   this system (or synced via iCal) or **double-bookings will happen outside our control**.
3. **Unverified inventory data:** capacity and unit counts are unknown (section 1).
4. **Paystack onboarding:** a live account needs business verification (CAC documents, bank
   account). Test mode works immediately after sign-up.
5. **Email deliverability:** confirmation emails need a verified sending domain (DNS records).
6. **WhatsApp Business API:** needs a verified Meta Business account and pre-approved message
   templates. Planned as optional; email is the primary channel.
7. **Two phone numbers in use:** +234 805 555 0061 (brief) vs +234 916 714 0000 (old site and Instagram).
8. **Design continuity:** booking pages reuse the existing tokens and components; existing
   sections stay unchanged except that "Book Now" buttons point to the new flow (WhatsApp stays as a
   secondary contact option).

---

## 7. Decisions requiring business-owner approval

| # | Decision | Recommendation |
|---|---|---|
| 1 | Hosting: A (Vercel), B (Pages + Supabase functions) or C (own server) | **A** |
| 2 | Database provider | **Supabase** (Postgres + staff auth) |
| 3 | Monthly running cost (~$45/mo for Vercel Pro + Supabase Pro at launch; free tiers usable during development) | Approve budget |
| 4 | Payment gateway | **Paystack**: owner creates the account and shares **test** keys |
| 5 | Manual bank-transfer fallback: allowed? Which account? Who may verify? | Allow; owner/manager only |
| 6 | Hold duration during checkout (and for manual transfers) | 20 min online; 12 h manual transfer |
| 7 | Cancellation & refund policy (deadlines, % refunded) | Owner to define |
| 8 | Extra charges: caution deposit, VAT, service charge, cleaning fee? | Owner to confirm |
| 9 | Check-in / check-out times, minimum nights | Owner to confirm |
| 10 | Inventory: number of units per category, max guests, verified amenities | **Required before Phase 2 testing** |
| 11 | Other sales channels (OTAs, walk-ins) and how they'll be recorded | Owner to confirm |
| 12 | Email provider + sending domain (e.g. bookings@elicris…) | Resend or Postmark |
| 13 | WhatsApp Business API now or later | Later (email first) |
| 14 | Official booking phone number | Owner to confirm |
| 15 | Staff list and roles | Owner to provide |

---

## 8. Implementation plan (after approval)

| Phase | Deliverable | Can start before all decisions? |
|---|---|---|
| 2. Database & backend | Schema + migrations, state machine, holds, exclusion constraints, availability API, audit log; concurrency tests against real Postgres | Yes, once **#1–2** are approved (uses placeholder inventory until #10) |
| 3. Customer booking UI | `/book` multi-step flow in the site's design language, summary, booking page | Yes |
| 4. Payments | Paystack initialize, webhook, verify, idempotency; transfer flows | Needs **#4** test keys, **#5–6** |
| 5. Admin dashboard | Overview, reservations, payments, verification, availability calendar, blocks | Needs **#15** |
| 6. Confirmation documents & notifications | Reference numbers, PDF slip, emails, staff alerts | Needs **#12** |
| 7. Testing & deployment | All 15 scenarios from the brief automated (unit + integration + Playwright end-to-end), security review, deployment guide | Production go-live needs explicit approval |

Every phase ends with a report (inspected / implemented / files / tests / issues / decisions) and
logical commits. Nothing is deployed to production, and no live payment settings are changed,
without approval.
