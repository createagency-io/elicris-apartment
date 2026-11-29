-- =====================================================================
-- Booking engine: status machine, availability, holds, expiry,
-- customer access.
--
-- Error codes raised (mapped to HTTP responses by the Edge Functions):
--   EL001 invalid dates          EL006 not found / bad access token
--   EL002 too many guests        EL007 payment amount/currency mismatch
--   EL003 not available          EL008 forbidden
--   EL004 unknown category       EL009 hold expired
--   EL005 invalid status change  EL010 invalid input
-- =====================================================================

create function app.settings()
returns public.settings
language sql stable
set search_path = public, pg_temp
as $$ select * from public.settings where id $$;

-- Today's date in Lagos (bookings use local calendar dates).
create function app.today()
returns date
language sql stable
set search_path = public, app, pg_temp
as $$ select (now() at time zone (app.settings()).timezone)::date $$;

-- Short, unambiguous references (no 0/O, 1/I/L).
create function app.random_code(len int)
returns text
language plpgsql volatile
set search_path = public, extensions, pg_temp
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(len);
  out text := '';
begin
  for i in 0 .. len - 1 loop
    out := out || substr(alphabet, 1 + (get_byte(bytes, i) % length(alphabet)), 1);
  end loop;
  return out;
end;
$$;

create function app.sha256(t text)
returns bytea
language sql immutable
set search_path = public, extensions, pg_temp
as $$ select extensions.digest(t, 'sha256') $$;

-- ---------------------------------------------------------------------
-- Audit + notifications helpers
-- ---------------------------------------------------------------------
create function app.audit(
  p_actor_type public.actor_type, p_actor_id uuid, p_actor_label text,
  p_action text, p_entity text, p_entity_id uuid, p_booking_id uuid,
  p_details jsonb default '{}'::jsonb
)
returns void
language sql
set search_path = public, pg_temp
as $$
  insert into public.audit_logs (actor_type, actor_id, actor_label, action, entity, entity_id, booking_id, details)
  values (p_actor_type, p_actor_id, p_actor_label, p_action, p_entity, p_entity_id, p_booking_id, coalesce(p_details, '{}'::jsonb));
$$;

-- Queue a notification once (dedupe_key makes repeats harmless).
create function app.notify(
  p_booking_id uuid, p_audience text, p_template text, p_payload jsonb default '{}'::jsonb,
  p_channel public.notification_channel default 'email',
  -- set when the same template may legitimately repeat (e.g. one per payment)
  p_dedupe_suffix text default null
)
returns void
language plpgsql
set search_path = public, app, pg_temp
as $$
declare
  v_recipient text;
begin
  if p_audience = 'customer' then
    select guest_email into v_recipient from public.bookings where id = p_booking_id;
  else
    v_recipient := (app.settings()).staff_notification_email;
  end if;

  insert into public.notifications (booking_id, audience, channel, template, recipient, payload, dedupe_key)
  values (p_booking_id, p_audience, p_channel, p_template, v_recipient, coalesce(p_payload, '{}'::jsonb),
          concat_ws(':', p_booking_id, p_audience, p_channel, p_template, p_dedupe_suffix))
  on conflict (dedupe_key) do nothing;
end;
$$;

-- ---------------------------------------------------------------------
-- Status machine. The ONLY place booking.status changes.
-- ---------------------------------------------------------------------
create function app.allowed_transition(p_from public.booking_status, p_to public.booking_status)
returns boolean
language sql immutable parallel safe
as $$
  select case p_from
    when 'PENDING'              then p_to in ('PAYMENT_INITIATED', 'PAYMENT_VERIFICATION', 'EXPIRED', 'CANCELLED')
    when 'PAYMENT_INITIATED'    then p_to in ('PAYMENT_VERIFICATION', 'PAYMENT_FAILED', 'EXPIRED', 'CANCELLED')
    when 'PAYMENT_FAILED'       then p_to in ('PAYMENT_INITIATED', 'PAYMENT_VERIFICATION', 'EXPIRED', 'CANCELLED')
    when 'PAYMENT_VERIFICATION' then p_to in ('CONFIRMED', 'PAYMENT_FAILED', 'REFUND_PENDING')
    when 'CONFIRMED'            then p_to in ('CHECKED_IN', 'CANCELLED')
    when 'CHECKED_IN'           then p_to in ('CHECKED_OUT')
    -- a verified payment can still arrive after expiry/cancellation (late payment)
    when 'EXPIRED'              then p_to in ('PAYMENT_VERIFICATION')
    when 'CANCELLED'            then p_to in ('PAYMENT_VERIFICATION', 'REFUND_PENDING')
    when 'REFUND_PENDING'       then p_to in ('REFUNDED')
    else false                  -- CHECKED_OUT, REFUNDED are final
  end
$$;

create function app.transition_booking(
  p_booking_id uuid, p_to public.booking_status,
  p_actor_type public.actor_type, p_actor_id uuid, p_actor_label text,
  p_reason text default null, p_details jsonb default '{}'::jsonb
)
returns public.bookings
language plpgsql
set search_path = public, app, pg_temp
as $$
declare
  b public.bookings;
begin
  select * into b from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'Booking not found' using errcode = 'EL006';
  end if;

  if not app.allowed_transition(b.status, p_to) then
    raise exception 'Cannot change booking % from % to %', b.reference, b.status, p_to using errcode = 'EL005';
  end if;

  update public.bookings set
    status = p_to,
    confirmed_at = case when p_to = 'CONFIRMED' then now() else confirmed_at end,
    cancelled_at = case when p_to = 'CANCELLED' then now() else cancelled_at end,
    cancellation_reason = case when p_to = 'CANCELLED' then p_reason else cancellation_reason end,
    checked_in_at = case when p_to = 'CHECKED_IN' then now() else checked_in_at end,
    checked_out_at = case when p_to = 'CHECKED_OUT' then now() else checked_out_at end
  where id = p_booking_id
  returning * into b;

  perform app.audit(p_actor_type, p_actor_id, p_actor_label, 'booking.status_changed', 'booking', b.id, b.id,
    jsonb_build_object('to', p_to, 'reason', p_reason) || coalesce(p_details, '{}'::jsonb));
  return b;
end;
$$;

-- ---------------------------------------------------------------------
-- Stay validation
-- ---------------------------------------------------------------------
create function app.validate_stay(p_check_in date, p_check_out date)
returns void
language plpgsql stable
set search_path = public, app, pg_temp
as $$
declare
  s public.settings := app.settings();
  v_nights int;
begin
  if p_check_in is null or p_check_out is null then
    raise exception 'Choose check-in and check-out dates' using errcode = 'EL001';
  end if;
  if p_check_in < app.today() then
    raise exception 'Check-in cannot be in the past' using errcode = 'EL001';
  end if;
  if p_check_in > app.today() + s.max_advance_days then
    raise exception 'Bookings open % days ahead', s.max_advance_days using errcode = 'EL001';
  end if;
  v_nights := p_check_out - p_check_in;
  if v_nights < s.min_nights then
    raise exception 'Minimum stay is % night(s)', s.min_nights using errcode = 'EL001';
  end if;
  if v_nights > s.max_nights then
    raise exception 'Maximum stay is % nights', s.max_nights using errcode = 'EL001';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- Holds that ran out are released. Called before every allocation and
-- every minute by pg_cron.
-- ---------------------------------------------------------------------
create function app.expire_stale_holds(p_category_id uuid default null)
returns int
language plpgsql
set search_path = public, app, pg_temp
as $$
declare
  r record;
  n int := 0;
begin
  for r in
    select id from public.bookings
    where status in ('PENDING', 'PAYMENT_INITIATED', 'PAYMENT_FAILED')
      and hold_expires_at < now()
      and (p_category_id is null or category_id = p_category_id)
    for update skip locked
  loop
    perform app.transition_booking(r.id, 'EXPIRED', 'system', null, 'hold-expiry', 'Hold expired before payment');
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- Is this booking's hold still running? (Verification holds never auto-expire.)
create function app.hold_is_live(b public.bookings)
returns boolean
language sql stable
as $$
  select app.occupies_inventory(b.status)
     and (b.status not in ('PENDING', 'PAYMENT_INITIATED', 'PAYMENT_FAILED') or b.hold_expires_at >= now())
$$;

-- First free apartment in a category for the dates. Caller must hold the
-- category's unit locks (see app.lock_category).
create function app.find_free_unit(p_category_id uuid, p_check_in date, p_check_out date)
returns uuid
language sql stable
set search_path = public, app, pg_temp
as $$
  select u.id
  from public.apartment_units u
  where u.category_id = p_category_id
    and u.is_active
    and not exists (
      select 1 from public.bookings b
      where b.unit_id = u.id
        and b.stay && daterange(p_check_in, p_check_out, '[)')
        and app.occupies_inventory(b.status)
    )
    and not exists (
      select 1 from public.availability_blocks x
      where x.unit_id = u.id and x.span && daterange(p_check_in, p_check_out, '[)')
    )
  order by u.label
  limit 1
$$;

-- Serialises all allocations within one category.
create function app.lock_category(p_category_id uuid)
returns void
language sql
set search_path = public, pg_temp
as $$
  select 1 from public.apartment_units where category_id = p_category_id order by id for update;
$$;

-- ---------------------------------------------------------------------
-- Public availability (read-only).
-- ---------------------------------------------------------------------
create function app.availability(p_check_in date, p_check_out date, p_guests int default 1)
returns table (
  category_id uuid, slug text, name text, description text,
  nightly_rate_kobo bigint, max_guests int, bedrooms int,
  amenities text[], images text[], data_verified boolean,
  units_total int, units_available int, nights int, total_kobo bigint, fits_guests boolean
)
language plpgsql stable
set search_path = public, app, pg_temp
as $$
#variable_conflict use_column
begin
  perform app.validate_stay(p_check_in, p_check_out);
  if p_guests is null or p_guests < 1 or p_guests > 20 then
    raise exception 'Guests must be between 1 and 20' using errcode = 'EL010';
  end if;

  return query
  select c.id, c.slug, c.name, c.description, c.nightly_rate_kobo, c.max_guests, c.bedrooms,
         c.amenities, c.images, c.data_verified,
         count(u.id)::int,
         count(u.id) filter (
           where not exists (
             select 1 from public.bookings b
             where b.unit_id = u.id
               and b.stay && daterange(p_check_in, p_check_out, '[)')
               and app.occupies_inventory(b.status)
               -- a hold that has run out (but not yet swept) no longer counts
               and app.hold_is_live(b)
           )
           and not exists (
             select 1 from public.availability_blocks x
             where x.unit_id = u.id and x.span && daterange(p_check_in, p_check_out, '[)')
           )
         )::int,
         (p_check_out - p_check_in),
         c.nightly_rate_kobo * (p_check_out - p_check_in),
         p_guests <= c.max_guests
  from public.apartment_categories c
  left join public.apartment_units u on u.category_id = c.id and u.is_active
  where c.is_active
  group by c.id
  order by c.sort_order, c.nightly_rate_kobo;
end;
$$;

-- ---------------------------------------------------------------------
-- Create a booking hold (Step 3 → 4 of the customer flow).
-- Returns the secret access token ONCE; only its hash is stored.
-- ---------------------------------------------------------------------
create function app.create_booking_hold(
  p_category_slug text, p_check_in date, p_check_out date, p_guests int,
  p_full_name text, p_email text, p_phone text, p_special_requests text default null
)
returns table (booking_id uuid, reference text, access_token text, total_kobo bigint,
               nights int, hold_expires_at timestamptz)
language plpgsql
set search_path = public, app, extensions, pg_temp
as $$
#variable_conflict use_column
declare
  s public.settings := app.settings();
  c public.apartment_categories;
  v_unit uuid;
  v_customer uuid;
  v_token text := encode(extensions.gen_random_bytes(32), 'hex');
  v_ref text;
  v_email text := lower(trim(p_email));
  v_name text := regexp_replace(trim(p_full_name), '\s+', ' ', 'g');
  v_phone text := regexp_replace(trim(p_phone), '[\s()-]', '', 'g');
  b public.bookings;
begin
  -- input validation (Edge Functions validate too; this is the last line of defence)
  if v_name is null or char_length(v_name) not between 2 and 120 then
    raise exception 'Enter your full name' using errcode = 'EL010';
  end if;
  if v_email is null or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' or char_length(v_email) > 254 then
    raise exception 'Enter a valid email address' using errcode = 'EL010';
  end if;
  if v_phone is null or v_phone !~ '^\+?[0-9]{7,15}$' then
    raise exception 'Enter a valid phone number' using errcode = 'EL010';
  end if;
  if p_special_requests is not null and char_length(p_special_requests) > 1000 then
    raise exception 'Special requests are limited to 1000 characters' using errcode = 'EL010';
  end if;
  perform app.validate_stay(p_check_in, p_check_out);

  select * into c from public.apartment_categories where slug = p_category_slug and is_active;
  if not found then
    raise exception 'Apartment type not found' using errcode = 'EL004';
  end if;
  if p_guests is null or p_guests < 1 or p_guests > c.max_guests then
    raise exception 'The % sleeps up to % guests', c.name, c.max_guests using errcode = 'EL002';
  end if;

  -- serialise allocation for this category, release stale holds, pick a unit
  perform app.lock_category(c.id);
  perform app.expire_stale_holds(c.id);
  v_unit := app.find_free_unit(c.id, p_check_in, p_check_out);
  if v_unit is null then
    raise exception 'Sorry, the % is fully booked for those dates', c.name using errcode = 'EL003';
  end if;

  insert into public.customers (email, full_name, phone)
  values (v_email, v_name, v_phone)
  on conflict (email) do update set full_name = excluded.full_name, phone = excluded.phone
  returning id into v_customer;

  loop
    v_ref := 'ELA-' || app.random_code(6);
    exit when not exists (select 1 from public.bookings x where x.reference = v_ref);
  end loop;

  insert into public.bookings (
    reference, status, category_id, unit_id, customer_id,
    guest_name, guest_email, guest_phone, guests, special_requests,
    check_in, check_out, nightly_rate_kobo, total_kobo, hold_expires_at, access_token_hash
  ) values (
    v_ref, 'PENDING', c.id, v_unit, v_customer,
    v_name, v_email, v_phone, p_guests, nullif(trim(p_special_requests), ''),
    p_check_in, p_check_out, c.nightly_rate_kobo,
    c.nightly_rate_kobo * (p_check_out - p_check_in),
    now() + make_interval(mins => s.online_hold_minutes),
    app.sha256(v_token)
  ) returning * into b;

  perform app.audit('customer', v_customer, v_email, 'booking.hold_created', 'booking', b.id, b.id,
    jsonb_build_object('category', c.slug, 'check_in', b.check_in, 'check_out', b.check_out,
                       'guests', b.guests, 'total_kobo', b.total_kobo));
  perform app.notify(b.id, 'customer', 'booking_initiated');
  perform app.notify(b.id, 'staff', 'staff_booking_initiated');

  return query select b.id, b.reference, v_token, b.total_kobo, b.nights, b.hold_expires_at;
end;
$$;

-- ---------------------------------------------------------------------
-- Customer access: reference + secret token from their private link.
-- ---------------------------------------------------------------------
create function app.booking_for_customer(p_reference text, p_token text)
returns public.bookings
language plpgsql stable
set search_path = public, app, pg_temp
as $$
declare
  b public.bookings;
begin
  select * into b from public.bookings
  where reference = upper(trim(p_reference))
    and access_token_hash = app.sha256(coalesce(p_token, ''));
  if not found then
    -- same error whether the reference or the token is wrong
    raise exception 'Booking not found' using errcode = 'EL006';
  end if;
  return b;
end;
$$;

-- Safe view of a booking for the customer (no internal ids or hashes).
create function app.customer_booking_view(p_reference text, p_token text)
returns jsonb
language plpgsql stable
set search_path = public, app, pg_temp
as $$
declare
  b public.bookings := app.booking_for_customer(p_reference, p_token);
  c public.apartment_categories;
  s public.settings := app.settings();
begin
  select * into c from public.apartment_categories where id = b.category_id;
  return jsonb_build_object(
    'reference', b.reference,
    'confirmationNumber', b.confirmation_number,
    'status', b.status,
    'holdActive', app.hold_is_live(b),
    'holdExpiresAt', b.hold_expires_at,
    'apartment', jsonb_build_object('slug', c.slug, 'name', c.name),
    'guestName', b.guest_name,
    'guestEmail', b.guest_email,
    'guests', b.guests,
    'checkIn', b.check_in,
    'checkOut', b.check_out,
    'nights', b.nights,
    'checkInTime', s.check_in_time,
    'checkOutTime', s.check_out_time,
    'nightlyRateKobo', b.nightly_rate_kobo,
    'extraCharges', b.extra_charges,
    'totalKobo', b.total_kobo,
    'currency', b.currency,
    'payments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'reference', p.provider_reference, 'method', p.method, 'status', p.status,
        'amountKobo', p.amount_kobo, 'paidAt', p.paid_at) order by p.created_at)
      from public.payments p where p.booking_id = b.id), '[]'::jsonb),
    'createdAt', b.created_at
  );
end;
$$;

-- Customer abandons checkout before paying.
create function app.release_hold(p_reference text, p_token text)
returns void
language plpgsql
set search_path = public, app, pg_temp
as $$
declare
  b public.bookings := app.booking_for_customer(p_reference, p_token);
begin
  if b.status not in ('PENDING', 'PAYMENT_INITIATED', 'PAYMENT_FAILED') then
    raise exception 'This booking can no longer be released online' using errcode = 'EL005';
  end if;
  if exists (select 1 from public.payments where booking_id = b.id and status in ('succeeded', 'pending_verification')) then
    raise exception 'A payment is already in progress for this booking' using errcode = 'EL005';
  end if;
  perform app.transition_booking(b.id, 'CANCELLED', 'customer', b.customer_id, b.guest_email,
    'Released by customer before payment');
end;
$$;

-- ---------------------------------------------------------------------
-- Rate limiting for public endpoints: true = allowed.
-- ---------------------------------------------------------------------
create function app.hit_rate_limit(p_key text, p_max int, p_window_seconds int)
returns boolean
language plpgsql
set search_path = public, app, pg_temp
as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits int;
begin
  insert into app.rate_limits (key, window_start, hits) values (p_key, v_window, 1)
  on conflict (key, window_start) do update set hits = app.rate_limits.hits + 1
  returning hits into v_hits;
  -- opportunistic cleanup
  delete from app.rate_limits where window_start < now() - interval '1 day';
  return v_hits <= p_max;
end;
$$;
