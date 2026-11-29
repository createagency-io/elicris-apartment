-- =====================================================================
-- Inventory protection: makes double-booking impossible at the
-- database level, whatever the application code does.
-- =====================================================================

-- Statuses that occupy an apartment for its dates. (EXPIRED, CANCELLED,
-- REFUND_PENDING, REFUNDED and CHECKED_OUT release the dates.)
create function app.occupies_inventory(s public.booking_status)
returns boolean
language sql immutable parallel safe
as $$
  select s in ('PENDING', 'PAYMENT_INITIATED', 'PAYMENT_VERIFICATION',
               'PAYMENT_FAILED', 'CONFIRMED', 'CHECKED_IN')
$$;

-- 1. Two active bookings can never overlap on the same apartment.
--    Postgres enforces this even for transactions committing at the same instant.
alter table public.bookings
  add constraint bookings_no_overlapping_stays
  exclude using gist (unit_id with =, stay with &&)
  where (status in ('PENDING', 'PAYMENT_INITIATED', 'PAYMENT_VERIFICATION',
                    'PAYMENT_FAILED', 'CONFIRMED', 'CHECKED_IN'));

-- 2. Two blocks can never overlap on the same apartment.
alter table public.availability_blocks
  add constraint blocks_no_overlap
  exclude using gist (unit_id with =, span with &&);

-- 3. Bookings vs blocks (two different tables, so a trigger). Each trigger
--    first locks the apartment row, so concurrent writers queue up and
--    always see each other's committed rows.
--    Note: generated columns (stay/span) are not computed yet in BEFORE
--    triggers, so the ranges are built from the date columns here.
create function app.guard_booking_inventory()
returns trigger
language plpgsql
set search_path = public, app, pg_temp
as $$
declare
  v_unit_category uuid;
  v_max_guests int;
begin
  if not app.occupies_inventory(new.status) then
    return new;
  end if;

  select category_id into v_unit_category
  from public.apartment_units where id = new.unit_id for update;

  if v_unit_category is distinct from new.category_id then
    raise exception 'Unit does not belong to the booked category' using errcode = 'EL010';
  end if;

  select max_guests into v_max_guests from public.apartment_categories where id = new.category_id;
  if new.guests > v_max_guests then
    raise exception 'Too many guests for this apartment' using errcode = 'EL002';
  end if;

  if exists (
    select 1 from public.availability_blocks b
    where b.unit_id = new.unit_id and b.span && daterange(new.check_in, new.check_out, '[)')
  ) then
    raise exception 'Apartment is blocked for these dates' using errcode = 'EL003';
  end if;

  return new;
end;
$$;

create trigger bookings_guard_inventory
  before insert or update of unit_id, check_in, check_out, status, guests on public.bookings
  for each row execute function app.guard_booking_inventory();

create function app.guard_block_inventory()
returns trigger
language plpgsql
set search_path = public, app, pg_temp
as $$
begin
  perform 1 from public.apartment_units where id = new.unit_id for update;

  if exists (
    select 1 from public.bookings bk
    where bk.unit_id = new.unit_id
      and bk.stay && daterange(new.starts_on, new.ends_on, '[)')
      and app.occupies_inventory(bk.status)
  ) then
    raise exception 'There are bookings on these dates' using errcode = 'EL003';
  end if;
  return new;
end;
$$;

create trigger blocks_guard_inventory
  before insert or update of unit_id, starts_on, ends_on on public.availability_blocks
  for each row execute function app.guard_block_inventory();

-- ---------------------------------------------------------------------
-- updated_at maintenance
-- ---------------------------------------------------------------------
create function app.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger touch before update on public.apartment_categories for each row execute function app.touch_updated_at();
create trigger touch before update on public.customers for each row execute function app.touch_updated_at();
create trigger touch before update on public.bookings for each row execute function app.touch_updated_at();
create trigger touch before update on public.payments for each row execute function app.touch_updated_at();
create trigger touch before update on public.refunds for each row execute function app.touch_updated_at();
create trigger touch before update on public.settings for each row execute function app.touch_updated_at();

-- ---------------------------------------------------------------------
-- Audit log is append-only: no updates, no deletes, for anyone.
-- ---------------------------------------------------------------------
create function app.audit_logs_immutable()
returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_logs is append-only' using errcode = 'EL008';
end;
$$;

create trigger audit_logs_no_update before update or delete on public.audit_logs
  for each row execute function app.audit_logs_immutable();
create trigger audit_logs_no_truncate before truncate on public.audit_logs
  for each statement execute function app.audit_logs_immutable();
