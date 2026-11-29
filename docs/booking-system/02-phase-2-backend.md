# Booking & Reservation System: Phase 2 (Database & Backend)

Architecture: **Option B**. The website stays a static export on GitHub Pages; the backend
is **Supabase** (PostgreSQL + Edge Functions + Auth for staff).

```
Website (GitHub Pages) ──HTTPS + publishable key──► Edge Function `booking` (Deno)
                                                          │ direct SQL (SUPABASE_DB_URL)
Admin dashboard (Phase 5) ──Supabase Auth + RLS────► PostgreSQL ◄─ pg_cron (expire holds)
                                                     schema app: all business rules
Paystack webhooks (Phase 4) ────────────────────► Edge Function `paystack-webhook`
```

---

## 1. What was implemented

### Database (`supabase/migrations/`)

| Migration | Contents |
|---|---|
| `…160000_booking_schema.sql` | Enums, settings, categories, units, customers, staff, bookings, payments, payment events, refunds, availability blocks, notifications outbox, audit log, rate limits |
| `…160100_inventory_protection.sql` | Exclusion constraints (no overlapping bookings/blocks per unit), booking↔block trigger with unit-row locking, append-only audit log |
| `…160200_booking_engine.sql` | Status machine (the only place status changes), stay validation, availability, holds with expiry, customer access via secret link, rate limiting |
| `…160300_payments.sql` | Online payment start, **the single confirmation path** (`app.apply_verified_payment`), idempotent provider events, failures, manual transfer claims |
| `…160400_staff_and_security.sql` | Staff operations (verify/reject transfer, cancel, refund, check-in/out, block dates), role checks, RLS, privileges, pg_cron schedule |

`supabase/seed.sql` loads the three categories with **verified prices** and **placeholder
capacity and units (2 per category)** for local and staging use only.

### Key design decisions

- **Money in kobo** (integers). Prices are snapshotted on each booking.
- **Unit-level inventory.** Each category has physical units; a hold is allocated to a
  specific unit. Availability = free units in the category.
- **Holds are bookings** in `PENDING` / `PAYMENT_INITIATED` / `PAYMENT_FAILED` with
  `hold_expires_at` (20 min by default). They occupy inventory, so the database's exclusion
  constraint protects them too. (This replaces the brief's suggested separate `booking_holds`
  table: one row per reservation is simpler and keeps holds under the same constraints.)
- **Expiry**: stale holds are expired before every allocation (same transaction) and every
  minute by pg_cron. Availability already ignores holds that have run out.
- **Bank-transfer verification holds never auto-expire**: the customer may already have paid.
  `hold_expires_at` becomes the staff verification deadline instead.
- **Confirmation** happens only in `app.apply_verified_payment`, called after a provider-verified
  payment (Phase 4) or a staff-verified transfer. It checks amount and currency, is idempotent,
  and handles late payments (re-allocates if possible, otherwise `REFUND_PENDING`) and duplicate
  payments (refund queued). Exactly one payment per booking can be `applied`.
- **Customers have no accounts.** A 64-hex secret token is returned once at hold creation; only its
  SHA-256 hash is stored. Reference + token are required to view or act on a booking.
- **Staff** are Supabase Auth users listed in `staff_members` with role `owner`, `manager` or
  `front_desk`. Payment verification, refunds, cancellations and date blocks need owner/manager.
- **Everything sensitive is audited** in `audit_logs`, which nobody can update or delete.
- **Notifications** are queued in an outbox with a de-duplication key; sending comes in Phase 6.

### Status lifecycle

```
PENDING ─► PAYMENT_INITIATED ─► PAYMENT_VERIFICATION ─► CONFIRMED ─► CHECKED_IN ─► CHECKED_OUT
   │  ▲            │                    │      ▲             │
   │  └─ PAYMENT_FAILED ◄───────────────┘      │             ├─► CANCELLED ─► REFUND_PENDING ─► REFUNDED
   ▼                                           │             │
EXPIRED / CANCELLED ── verified late payment ──┘ (or ─► REFUND_PENDING if the dates are gone)
```

### Edge Function `booking` (`supabase/functions/booking/`)

Requires the publishable key in the `apikey` header. CORS is limited to `ALLOWED_ORIGINS`.

| Method & path | Body / query | Response |
|---|---|---|
| `GET /booking/availability` | `checkIn`, `checkOut` (YYYY-MM-DD), `guests` | categories with price, total, availability |
| `POST /booking/holds` | `category, checkIn, checkOut, guests, fullName, email, phone, specialRequests?` | `201 { reference, accessToken, totalKobo, nights, holdExpiresAt }` |
| `POST /booking/view` | `reference, token` | the customer's booking (no internal ids) |
| `POST /booking/release` | `reference, token` | `204` (only before payment) |

Errors: `{ "error": { "code", "message" } }`. Codes: `invalid_input` / `invalid_dates` /
`too_many_guests` (400), `not_found` (404), `not_available` / `invalid_state` (409),
`hold_expired` (410), `rate_limited` (429), `server_error` (500, details only in logs).

Rate limits per visitor (hashed IP) per 10 minutes: availability 120, holds 10, view 60, release 20.

---

## 2. Tests

```bash
npm test                  # everything below
npm run test:db           # 38 database tests (Node + real PostgreSQL)
npm run test:functions    # 7 Edge Function tests (Deno + real PostgreSQL)
npm run check:functions   # deno type-check + lint
```

They need PostgreSQL 16+ on `localhost:54329` (override with `TEST_PG_HOST`, `TEST_PG_PORT`,
`TEST_PG_PASSWORD`, `TEST_PG_URL`). GitHub Actions runs them on every push
(`.github/workflows/test.yml`).

| Brief scenario | Covered by |
|---|---|
| 1 Successful online payment | `payments.test.mjs` (DB side; Paystack HTTP in Phase 4) |
| 2 Failed online payment | `payments.test.mjs` |
| 3 Duplicate webhook | `payments.test.mjs` (same event and different event) |
| 4 Invalid amount / currency | `payments.test.mjs`, `staff-and-security.test.mjs` |
| 5 Invalid transaction reference | `payments.test.mjs` |
| 6 Bank transfer verified | `staff-and-security.test.mjs` |
| 7 Unverified bank transfer | `payments.test.mjs` |
| 8 Expired hold | `inventory.test.mjs`, late-payment tests in `payments.test.mjs` |
| 9 Two customers, same inventory | `inventory.test.mjs` (12 concurrent connections, last unit) |
| 10 Another customer's booking | `staff-and-security.test.mjs`, `handler.test.ts` |
| 11 Unauthorised admin access | `staff-and-security.test.mjs` (front desk, non-staff, anon, deactivated) |
| 12 Cancellation | `staff-and-security.test.mjs` |
| 13 Refund workflow | `staff-and-security.test.mjs` |
| 14 PDF confirmation | Phase 6 |
| 15 Notification delivery | Queueing tested; delivery in Phase 6 |

---

## 3. Deploying the backend (when a Supabase project exists)

Run in the project folder. Nothing here touches the live website.

1. Create a Supabase project (region: closest available to Nigeria, e.g. EU West / London).
2. Link it and push the migrations:
   ```bash
   npx supabase login
   ```
   ```bash
   npx supabase link --project-ref <project-ref>
   ```
   ```bash
   npx supabase db push
   ```
3. Load inventory. Use the seed only for staging; for production, enter the **confirmed**
   categories and units.
4. Set function settings and deploy:
   ```bash
   npx supabase secrets set ALLOWED_ORIGINS=https://createagency-io.github.io
   ```
   ```bash
   npx supabase functions deploy booking
   ```
5. In Dashboard → Database → Extensions, confirm **pg_cron** is enabled, and re-run the last
   block of `…160400_staff_and_security.sql` if the schedule wasn't created.
6. Set `settings.staff_notification_email`.

The website will need two public values in Phase 3: the project URL and the **publishable**
key (safe to expose). The secret/service keys must never be put in the website.

---

## 4. Outstanding issues

- Capacity, amenities and **number of units** are placeholders (`data_verified = false`).
- Hold length (20 min), transfer verification window (12 h), min/max nights, check-in/out times
  are defaults in `public.settings` awaiting the owner's decisions.
- No Supabase project exists yet, so nothing has been tested on Supabase itself. Locally, the
  migrations run on PostgreSQL 16 with a small stand-in for Supabase's `auth` schema and roles
  (`tests/db/supabase-shim.sql`); Supabase runs PostgreSQL 17.
- The website still books via WhatsApp until Phase 3 connects it.

## 5. Decisions needed from the business owner

1. Create the Supabase account/project (or authorise us to), and agree the plan (Free for
   development; Pro ~$25/month recommended at launch for backups).
2. Number of apartments per category, and maximum guests for each.
3. Hold length, transfer verification window, min/max nights, check-in/out times.
4. Staff list and roles (owner / manager / front desk).
5. Email address that should receive staff alerts.
