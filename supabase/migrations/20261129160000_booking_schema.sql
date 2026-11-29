-- =====================================================================
-- Elicris booking system: schema (types + tables)
--
-- Conventions
--   • Money is stored as integer kobo (₦1 = 100 kobo). Never floats.
--   • Dates are local Lagos calendar dates; a stay is [check_in, check_out).
--   • Business rules live in schema `app` (see later migrations). The
--     `public` schema holds data, protected by row-level security.
-- =====================================================================

create extension if not exists btree_gist with schema extensions;
create extension if not exists pgcrypto with schema extensions;

create schema if not exists app;
comment on schema app is 'Booking business logic. Not exposed through the Supabase API.';

-- ---------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------
create type public.booking_status as enum (
  'PENDING',               -- dates held, customer details captured, no payment yet
  'PAYMENT_INITIATED',     -- customer sent to the payment provider
  'PAYMENT_VERIFICATION',  -- payment being verified (webhook or staff check)
  'CONFIRMED',             -- verified payment; reservation guaranteed
  'CHECKED_IN',
  'CHECKED_OUT',
  'PAYMENT_FAILED',        -- attempt failed; hold continues until it expires
  'EXPIRED',               -- hold ran out before a verified payment
  'CANCELLED',
  'REFUND_PENDING',
  'REFUNDED'
);

create type public.payment_method as enum ('paystack', 'bank_transfer_manual');

create type public.payment_status as enum (
  'initiated', 'pending_verification', 'succeeded', 'failed', 'rejected', 'refunded'
);

create type public.refund_status as enum ('pending', 'processing', 'processed', 'failed');
create type public.staff_role as enum ('owner', 'manager', 'front_desk');
create type public.actor_type as enum ('system', 'customer', 'staff', 'provider');
create type public.notification_channel as enum ('email', 'whatsapp');
create type public.notification_status as enum ('queued', 'sending', 'sent', 'failed', 'cancelled');

-- ---------------------------------------------------------------------
-- Settings (single row). ⚠ Values are placeholders until the owner decides.
-- ---------------------------------------------------------------------
create table public.settings (
  id boolean primary key default true check (id),
  timezone text not null default 'Africa/Lagos',
  currency text not null default 'NGN' check (currency = 'NGN'),
  online_hold_minutes int not null default 20 check (online_hold_minutes between 5 and 120),
  transfer_verification_hours int not null default 12 check (transfer_verification_hours between 1 and 72),
  min_nights int not null default 1 check (min_nights >= 1),
  max_nights int not null default 60 check (max_nights >= min_nights),
  max_advance_days int not null default 365 check (max_advance_days between 1 and 730),
  check_in_time time not null default '14:00',
  check_out_time time not null default '12:00',
  staff_notification_email text,
  updated_at timestamptz not null default now()
);
insert into public.settings default values;

-- ---------------------------------------------------------------------
-- Inventory
-- ---------------------------------------------------------------------
create table public.apartment_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  name text not null check (char_length(name) between 2 and 80),
  description text,
  nightly_rate_kobo bigint not null check (nightly_rate_kobo > 0),
  max_guests int not null check (max_guests between 1 and 20),
  bedrooms int not null default 0 check (bedrooms between 0 and 10),
  amenities text[] not null default '{}',
  images text[] not null default '{}',
  -- false until the owner has confirmed capacity / amenities for this category
  data_verified boolean not null default false,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One row per physical apartment. Availability = free units per category.
create table public.apartment_units (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.apartment_categories (id) on delete restrict,
  label text not null check (char_length(label) between 1 and 40),
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  unique (category_id, label)
);
create index on public.apartment_units (category_id) where is_active;

-- ---------------------------------------------------------------------
-- People
-- ---------------------------------------------------------------------
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  full_name text not null,
  phone text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Staff accounts are Supabase Auth users with an explicit role here.
create table public.staff_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  email text not null,
  role public.staff_role not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Bookings
-- ---------------------------------------------------------------------
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,          -- shown to the customer, e.g. ELA-7KQ2MX
  confirmation_number text unique,         -- issued only when CONFIRMED
  status public.booking_status not null default 'PENDING',
  category_id uuid not null references public.apartment_categories (id),
  unit_id uuid not null references public.apartment_units (id),
  customer_id uuid not null references public.customers (id),
  -- snapshot of the guest's details at booking time
  guest_name text not null,
  guest_email text not null,
  guest_phone text not null,
  guests int not null check (guests between 1 and 20),
  special_requests text check (char_length(special_requests) <= 1000),
  check_in date not null,
  check_out date not null,
  stay daterange generated always as (daterange(check_in, check_out, '[)')) stored,
  nights int generated always as (check_out - check_in) stored,
  -- price snapshot (kobo)
  nightly_rate_kobo bigint not null check (nightly_rate_kobo > 0),
  extra_charges jsonb not null default '[]'::jsonb,
  total_kobo bigint not null check (total_kobo > 0),
  currency text not null default 'NGN',
  hold_expires_at timestamptz,
  -- sha256 of the secret token in the customer's private booking link
  access_token_hash bytea not null,
  paid_after_hold_expired boolean not null default false,
  confirmed_at timestamptz,
  cancelled_at timestamptz,
  cancellation_reason text,
  checked_in_at timestamptz,
  checked_out_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (check_out > check_in)
);
create index on public.bookings (status);
create index on public.bookings (check_in);
create index on public.bookings (check_out);
create index on public.bookings (customer_id);
create index on public.bookings (hold_expires_at)
  where status in ('PENDING', 'PAYMENT_INITIATED', 'PAYMENT_FAILED');

-- ---------------------------------------------------------------------
-- Payments
-- ---------------------------------------------------------------------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id),
  method public.payment_method not null,
  -- our reference: sent to Paystack, or used for manual transfers
  provider_reference text not null unique,
  amount_kobo bigint not null check (amount_kobo > 0),
  currency text not null default 'NGN',
  status public.payment_status not null default 'initiated',
  -- true for the one payment that actually paid for the booking; other
  -- successful payments (duplicates, too late) are refunded
  applied boolean not null default false,
  provider_transaction_id text,
  paid_at timestamptz,
  -- manual bank transfer: what the customer told us (never trusted on its own)
  customer_transfer_reference text,
  evidence_path text,
  -- staff verification
  verified_by uuid references public.staff_members (user_id),
  verified_at timestamptz,
  verification_note text,
  received_amount_kobo bigint,
  failure_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.payments (booking_id);
create index on public.payments (status);
-- A booking can only ever be paid for once.
create unique index payments_one_applied_per_booking
  on public.payments (booking_id) where applied;

-- Every webhook / verification event, exactly once (idempotency key).
create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_key text not null,
  event_type text not null,
  provider_reference text,
  payload jsonb not null default '{}'::jsonb,
  outcome text,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  unique (provider, event_key)
);
create index on public.payment_events (provider_reference);

create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id),
  payment_id uuid not null references public.payments (id),
  amount_kobo bigint not null check (amount_kobo > 0),
  reason text not null,
  status public.refund_status not null default 'pending',
  provider_refund_id text,
  requested_by uuid references public.staff_members (user_id),
  processed_by uuid references public.staff_members (user_id),
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.refunds (booking_id);
create index on public.refunds (status);

-- ---------------------------------------------------------------------
-- Availability blocks (maintenance, owner use…)
-- ---------------------------------------------------------------------
create table public.availability_blocks (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.apartment_units (id) on delete cascade,
  starts_on date not null,
  ends_on date not null,           -- exclusive, like check_out
  span daterange generated always as (daterange(starts_on, ends_on, '[)')) stored,
  reason text not null check (char_length(reason) between 2 and 200),
  created_by uuid references public.staff_members (user_id),
  created_at timestamptz not null default now(),
  check (ends_on > starts_on)
);

-- ---------------------------------------------------------------------
-- Notifications outbox (sent by a worker; see Phase 6)
-- ---------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references public.bookings (id),
  audience text not null check (audience in ('customer', 'staff')),
  channel public.notification_channel not null default 'email',
  template text not null,
  recipient text,
  payload jsonb not null default '{}'::jsonb,
  status public.notification_status not null default 'queued',
  attempts int not null default 0,
  last_error text,
  -- prevents the same notification being queued twice
  dedupe_key text not null unique,
  scheduled_at timestamptz not null default now(),
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.notifications (status, scheduled_at);

-- ---------------------------------------------------------------------
-- Audit log (append-only)
-- ---------------------------------------------------------------------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_type public.actor_type not null,
  actor_id uuid,
  actor_label text,
  action text not null,
  entity text not null,
  entity_id uuid,
  booking_id uuid,
  details jsonb not null default '{}'::jsonb
);
create index on public.audit_logs (booking_id);
create index on public.audit_logs (occurred_at desc);

-- ---------------------------------------------------------------------
-- Simple fixed-window rate limiting for public endpoints
-- ---------------------------------------------------------------------
create table app.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (key, window_start)
);
