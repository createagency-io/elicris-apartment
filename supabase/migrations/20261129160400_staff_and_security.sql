-- =====================================================================
-- Staff operations, access control and scheduled jobs.
--
-- Access model
--   • anon (website visitors): may read the active apartment catalogue.
--     Everything else goes through Edge Functions (server-side).
--   • authenticated + listed in staff_members: may READ operational data
--     (RLS) and perform actions ONLY via public.staff_* functions, which
--     check the role and write the audit log.
--   • No table accepts direct inserts/updates/deletes from the API.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Who is calling?
-- ---------------------------------------------------------------------
create function app.is_staff()
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.staff_members where user_id = auth.uid() and is_active)
$$;

create function app.require_staff(p_roles public.staff_role[])
returns public.staff_members
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  m public.staff_members;
begin
  select * into m from public.staff_members where user_id = auth.uid() and is_active;
  if not found or not (m.role = any (p_roles)) then
    raise exception 'You do not have permission to do this' using errcode = 'EL008';
  end if;
  return m;
end;
$$;

-- ---------------------------------------------------------------------
-- Staff operations (internal; take the acting staff member explicitly)
-- ---------------------------------------------------------------------
create function app.staff_verify_transfer(
  p_payment_id uuid, p_staff public.staff_members,
  p_received_amount_kobo bigint, p_bank_reference text, p_note text
)
returns text
language plpgsql
set search_path = public, app, pg_temp
as $$
declare
  p public.payments;
  v_outcome text;
begin
  select * into p from public.payments where id = p_payment_id for update;
  if not found then
    raise exception 'Payment not found' using errcode = 'EL006';
  end if;
  if p.method <> 'bank_transfer_manual' or p.status <> 'pending_verification' then
    raise exception 'Only bank transfers awaiting verification can be verified' using errcode = 'EL005';
  end if;
  if p_bank_reference is null or char_length(trim(p_bank_reference)) < 3 then
    raise exception 'Record the reference shown on the bank statement' using errcode = 'EL010';
  end if;

  update public.payments set
    verified_by = p_staff.user_id, verified_at = now(), verification_note = p_note
  where id = p.id;
  perform app.audit('staff', p_staff.user_id, p_staff.email, 'payment.transfer_verified', 'payment', p.id, p.booking_id,
    jsonb_build_object('received_kobo', p_received_amount_kobo, 'bank_reference', p_bank_reference, 'note', p_note));

  v_outcome := app.apply_verified_payment(p.id, trim(p_bank_reference), now(), p_received_amount_kobo, 'NGN',
                                           'staff', p_staff.user_id, p_staff.email);
  return v_outcome;
end;
$$;

create function app.staff_reject_transfer(p_payment_id uuid, p_staff public.staff_members, p_note text)
returns void
language plpgsql
set search_path = public, app, pg_temp
as $$
declare
  p public.payments;
  b public.bookings;
begin
  select * into p from public.payments where id = p_payment_id for update;
  if not found then
    raise exception 'Payment not found' using errcode = 'EL006';
  end if;
  if p.method <> 'bank_transfer_manual' or p.status <> 'pending_verification' then
    raise exception 'Only bank transfers awaiting verification can be rejected' using errcode = 'EL005';
  end if;
  if p_note is null or char_length(trim(p_note)) < 3 then
    raise exception 'Give a reason for rejecting the transfer' using errcode = 'EL010';
  end if;

  update public.payments set
    status = 'rejected', failure_reason = 'Transfer not found on statement',
    verified_by = p_staff.user_id, verified_at = now(), verification_note = p_note
  where id = p.id;

  select * into b from public.bookings where id = p.booking_id for update;
  if b.status = 'PAYMENT_VERIFICATION' then
    perform app.transition_booking(b.id, 'PAYMENT_FAILED', 'staff', p_staff.user_id, p_staff.email, p_note);
    -- give the customer a fresh window to pay properly
    update public.bookings set hold_expires_at = now() + make_interval(mins => (app.settings()).online_hold_minutes)
    where id = b.id;
  end if;
  perform app.audit('staff', p_staff.user_id, p_staff.email, 'payment.transfer_rejected', 'payment', p.id, b.id,
    jsonb_build_object('note', p_note));
  perform app.notify(b.id, 'customer', 'transfer_not_verified', jsonb_build_object('note', p_note), 'email', p.provider_reference);
end;
$$;

create function app.staff_cancel_booking(
  p_booking_id uuid, p_staff public.staff_members, p_reason text, p_refund_kobo bigint default 0
)
returns void
language plpgsql
set search_path = public, app, pg_temp
as $$
declare
  b public.bookings;
  p public.payments;
begin
  select * into b from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'Booking not found' using errcode = 'EL006';
  end if;
  if b.status not in ('PENDING', 'PAYMENT_INITIATED', 'PAYMENT_FAILED', 'CONFIRMED') then
    raise exception 'Bookings in status % cannot be cancelled', b.status using errcode = 'EL005';
  end if;
  if p_reason is null or char_length(trim(p_reason)) < 3 then
    raise exception 'Give a reason for the cancellation' using errcode = 'EL010';
  end if;
  p_refund_kobo := coalesce(p_refund_kobo, 0);

  select * into p from public.payments where booking_id = b.id and applied and status = 'succeeded';
  if p_refund_kobo < 0 or (p_refund_kobo > 0 and (p.id is null or p_refund_kobo > p.amount_kobo)) then
    raise exception 'Refund cannot exceed the amount paid' using errcode = 'EL010';
  end if;

  perform app.transition_booking(b.id, 'CANCELLED', 'staff', p_staff.user_id, p_staff.email, p_reason,
    jsonb_build_object('refund_kobo', p_refund_kobo));

  if p_refund_kobo > 0 then
    insert into public.refunds (booking_id, payment_id, amount_kobo, reason, requested_by)
    values (b.id, p.id, p_refund_kobo, 'Cancellation: ' || p_reason, p_staff.user_id);
    perform app.transition_booking(b.id, 'REFUND_PENDING', 'staff', p_staff.user_id, p_staff.email, 'Refund requested');
  end if;

  perform app.notify(b.id, 'customer', 'booking_cancelled', jsonb_build_object('refund_kobo', p_refund_kobo));
  perform app.notify(b.id, 'staff', 'staff_booking_cancelled', jsonb_build_object('reason', p_reason));
end;
$$;

-- Records that money has gone back to the customer (Paystack refund or
-- bank transfer). Phase 4 automates this for Paystack.
create function app.staff_mark_refund_processed(
  p_refund_id uuid, p_staff public.staff_members, p_provider_refund_id text
)
returns void
language plpgsql
set search_path = public, app, pg_temp
as $$
declare
  r public.refunds;
  b public.bookings;
begin
  select * into r from public.refunds where id = p_refund_id for update;
  if not found then
    raise exception 'Refund not found' using errcode = 'EL006';
  end if;
  if r.status not in ('pending', 'processing', 'failed') then
    raise exception 'Refund already processed' using errcode = 'EL005';
  end if;

  update public.refunds set
    status = 'processed', processed_by = p_staff.user_id, processed_at = now(),
    provider_refund_id = nullif(trim(p_provider_refund_id), '')
  where id = r.id;
  update public.payments set status = 'refunded'
  where id = r.payment_id
    and (select coalesce(sum(amount_kobo), 0) from public.refunds where payment_id = r.payment_id and status = 'processed')
        >= amount_kobo;

  select * into b from public.bookings where id = r.booking_id for update;
  if b.status = 'REFUND_PENDING'
     and not exists (select 1 from public.refunds where booking_id = b.id and status <> 'processed') then
    perform app.transition_booking(b.id, 'REFUNDED', 'staff', p_staff.user_id, p_staff.email, 'Refund processed');
  end if;
  perform app.audit('staff', p_staff.user_id, p_staff.email, 'refund.processed', 'refund', r.id, r.booking_id,
    jsonb_build_object('amount_kobo', r.amount_kobo, 'provider_refund_id', p_provider_refund_id));
  perform app.notify(r.booking_id, 'customer', 'refund_processed', jsonb_build_object('amount_kobo', r.amount_kobo),
    'email', r.id::text);
end;
$$;

create function app.staff_set_stay_status(p_booking_id uuid, p_staff public.staff_members, p_to public.booking_status)
returns void
language plpgsql
set search_path = public, app, pg_temp
as $$
declare
  b public.bookings;
begin
  if p_to not in ('CHECKED_IN', 'CHECKED_OUT') then
    raise exception 'Use check-in or check-out' using errcode = 'EL010';
  end if;
  select * into b from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'Booking not found' using errcode = 'EL006';
  end if;
  if p_to = 'CHECKED_IN' and b.check_in > app.today() then
    raise exception 'Check-in is not until %', b.check_in using errcode = 'EL001';
  end if;
  perform app.transition_booking(b.id, p_to, 'staff', p_staff.user_id, p_staff.email);
end;
$$;

create function app.staff_block_dates(
  p_unit_id uuid, p_starts_on date, p_ends_on date, p_reason text, p_staff public.staff_members
)
returns uuid
language plpgsql
set search_path = public, app, pg_temp
as $$
declare
  v_id uuid;
begin
  insert into public.availability_blocks (unit_id, starts_on, ends_on, reason, created_by)
  values (p_unit_id, p_starts_on, p_ends_on, trim(p_reason), p_staff.user_id)
  returning id into v_id;
  perform app.audit('staff', p_staff.user_id, p_staff.email, 'availability.blocked', 'availability_block', v_id, null,
    jsonb_build_object('unit_id', p_unit_id, 'starts_on', p_starts_on, 'ends_on', p_ends_on, 'reason', p_reason));
  return v_id;
end;
$$;

create function app.staff_unblock(p_block_id uuid, p_staff public.staff_members)
returns void
language plpgsql
set search_path = public, app, pg_temp
as $$
declare
  x public.availability_blocks;
begin
  delete from public.availability_blocks where id = p_block_id returning * into x;
  if not found then
    raise exception 'Block not found' using errcode = 'EL006';
  end if;
  perform app.audit('staff', p_staff.user_id, p_staff.email, 'availability.unblocked', 'availability_block', x.id, null,
    to_jsonb(x));
end;
$$;

-- ---------------------------------------------------------------------
-- Public RPC wrappers for the admin dashboard (supabase.rpc(...)).
-- Each checks the caller's role first.
-- ---------------------------------------------------------------------
create function public.staff_verify_transfer(
  payment_id uuid, received_amount_kobo bigint, bank_reference text, note text default null
)
returns text
language plpgsql security definer
set search_path = public, app, pg_temp
as $$
begin
  return app.staff_verify_transfer(payment_id, app.require_staff('{owner,manager}'),
                                   received_amount_kobo, bank_reference, note);
end;
$$;

create function public.staff_reject_transfer(payment_id uuid, note text)
returns void
language plpgsql security definer
set search_path = public, app, pg_temp
as $$
begin
  perform app.staff_reject_transfer(payment_id, app.require_staff('{owner,manager}'), note);
end;
$$;

create function public.staff_cancel_booking(booking_id uuid, reason text, refund_kobo bigint default 0)
returns void
language plpgsql security definer
set search_path = public, app, pg_temp
as $$
begin
  perform app.staff_cancel_booking(booking_id, app.require_staff('{owner,manager}'), reason, refund_kobo);
end;
$$;

create function public.staff_mark_refund_processed(refund_id uuid, provider_refund_id text default null)
returns void
language plpgsql security definer
set search_path = public, app, pg_temp
as $$
begin
  perform app.staff_mark_refund_processed(refund_id, app.require_staff('{owner,manager}'), provider_refund_id);
end;
$$;

create function public.staff_check_in(booking_id uuid)
returns void
language plpgsql security definer
set search_path = public, app, pg_temp
as $$
begin
  perform app.staff_set_stay_status(booking_id, app.require_staff('{owner,manager,front_desk}'), 'CHECKED_IN');
end;
$$;

create function public.staff_check_out(booking_id uuid)
returns void
language plpgsql security definer
set search_path = public, app, pg_temp
as $$
begin
  perform app.staff_set_stay_status(booking_id, app.require_staff('{owner,manager,front_desk}'), 'CHECKED_OUT');
end;
$$;

create function public.staff_block_dates(unit_id uuid, starts_on date, ends_on date, reason text)
returns uuid
language plpgsql security definer
set search_path = public, app, pg_temp
as $$
begin
  return app.staff_block_dates(unit_id, starts_on, ends_on, reason, app.require_staff('{owner,manager}'));
end;
$$;

create function public.staff_unblock(block_id uuid)
returns void
language plpgsql security definer
set search_path = public, app, pg_temp
as $$
begin
  perform app.staff_unblock(block_id, app.require_staff('{owner,manager}'));
end;
$$;

-- ---------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------
revoke all on schema app from public, anon, authenticated;
revoke all on all functions in schema app from public, anon, authenticated;
revoke all on all tables in schema app from public, anon, authenticated;
alter default privileges in schema app revoke execute on functions from public;

-- RLS policies call app.is_staff(), so signed-in users need just that.
grant usage on schema app to authenticated;
grant execute on function app.is_staff() to authenticated;

-- Staff RPCs: signed-in users only (the function then checks the role).
do $$
declare f text;
begin
  foreach f in array array[
    'public.staff_verify_transfer(uuid, bigint, text, text)',
    'public.staff_reject_transfer(uuid, text)',
    'public.staff_cancel_booking(uuid, text, bigint)',
    'public.staff_mark_refund_processed(uuid, text)',
    'public.staff_check_in(uuid)',
    'public.staff_check_out(uuid)',
    'public.staff_block_dates(uuid, date, date, text)',
    'public.staff_unblock(uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end;
$$;

-- No direct writes to any table through the API, ever.
revoke insert, update, delete, truncate on all tables in schema public from anon, authenticated;

-- ---------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------
alter table public.settings            enable row level security;
alter table public.apartment_categories enable row level security;
alter table public.apartment_units     enable row level security;
alter table public.customers           enable row level security;
alter table public.staff_members       enable row level security;
alter table public.bookings            enable row level security;
alter table public.payments            enable row level security;
alter table public.payment_events      enable row level security;
alter table public.refunds             enable row level security;
alter table public.availability_blocks enable row level security;
alter table public.notifications       enable row level security;
alter table public.audit_logs          enable row level security;

-- Public catalogue
create policy "catalogue is public" on public.apartment_categories
  for select to anon, authenticated using (is_active);

-- Staff read access
create policy "staff read" on public.settings            for select to authenticated using (app.is_staff());
create policy "staff read" on public.apartment_categories for select to authenticated using (app.is_staff());
create policy "staff read" on public.apartment_units     for select to authenticated using (app.is_staff());
create policy "staff read" on public.customers           for select to authenticated using (app.is_staff());
create policy "staff read" on public.staff_members       for select to authenticated using (app.is_staff());
create policy "staff read" on public.bookings            for select to authenticated using (app.is_staff());
create policy "staff read" on public.payments            for select to authenticated using (app.is_staff());
create policy "staff read" on public.payment_events      for select to authenticated using (app.is_staff());
create policy "staff read" on public.refunds             for select to authenticated using (app.is_staff());
create policy "staff read" on public.availability_blocks for select to authenticated using (app.is_staff());
create policy "staff read" on public.notifications       for select to authenticated using (app.is_staff());
create policy "staff read" on public.audit_logs          for select to authenticated using (app.is_staff());

-- The secret-link hash never leaves the database through the API:
-- staff get every bookings column except access_token_hash.
revoke select on public.bookings from anon, authenticated;
do $$
declare cols text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into cols
  from information_schema.columns
  where table_schema = 'public' and table_name = 'bookings' and column_name <> 'access_token_hash';
  execute format('grant select (%s) on public.bookings to authenticated', cols);
end;
$$;

-- ---------------------------------------------------------------------
-- Scheduled job: release expired holds every minute (pg_cron on Supabase).
-- Skipped where pg_cron isn't installed (e.g. plain local Postgres).
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule('elicris-expire-holds', '* * * * *', 'select app.expire_stale_holds()');
  end if;
end;
$$;
