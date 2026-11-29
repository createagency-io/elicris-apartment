-- =====================================================================
-- Payments: initiation, verified-payment processing (idempotent),
-- failures, and the manual bank-transfer workflow.
--
-- Golden rule: a booking becomes CONFIRMED only inside
-- app.apply_verified_payment, which is only called after the payment has
-- been verified server-side (Paystack webhook + Verify API) or by an
-- authorised staff member checking the bank statement.
-- =====================================================================

-- A verified payment arriving after a hold expired may move straight to
-- REFUND_PENDING when the apartment has been taken in the meantime.
create or replace function app.allowed_transition(p_from public.booking_status, p_to public.booking_status)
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
    when 'EXPIRED'              then p_to in ('PAYMENT_VERIFICATION', 'REFUND_PENDING')
    when 'CANCELLED'            then p_to in ('PAYMENT_VERIFICATION', 'REFUND_PENDING')
    when 'REFUND_PENDING'       then p_to in ('REFUNDED')
    else false
  end
$$;

create function app.new_confirmation_number()
returns text
language plpgsql
set search_path = public, app, pg_temp
as $$
declare
  v text;
begin
  loop
    v := 'ELC-' || to_char(app.today(), 'YYMMDD') || '-' || app.random_code(4);
    exit when not exists (select 1 from public.bookings where confirmation_number = v);
  end loop;
  return v;
end;
$$;

-- ---------------------------------------------------------------------
-- Customer starts an online (Paystack) payment.
-- ---------------------------------------------------------------------
create function app.start_online_payment(p_reference text, p_token text)
returns table (payment_id uuid, provider_reference text, amount_kobo bigint, currency text,
               email text, booking_reference text, hold_expires_at timestamptz)
language plpgsql
set search_path = public, app, pg_temp
as $$
#variable_conflict use_column
declare
  b public.bookings := app.booking_for_customer(p_reference, p_token);
  p public.payments;
begin
  select * into b from public.bookings where id = b.id for update;

  if b.status not in ('PENDING', 'PAYMENT_INITIATED', 'PAYMENT_FAILED') then
    raise exception 'This booking is not awaiting payment (status %)', b.status using errcode = 'EL005';
  end if;
  if b.hold_expires_at < now() then
    raise exception 'Your hold on these dates has expired. Please start again.' using errcode = 'EL009';
  end if;

  insert into public.payments (booking_id, method, provider_reference, amount_kobo, currency, status)
  values (b.id, 'paystack', b.reference || '-P' || app.random_code(5), b.total_kobo, b.currency, 'initiated')
  returning * into p;

  if b.status <> 'PAYMENT_INITIATED' then
    perform app.transition_booking(b.id, 'PAYMENT_INITIATED', 'customer', b.customer_id, b.guest_email,
      'Online payment started', jsonb_build_object('payment_reference', p.provider_reference));
  end if;
  perform app.audit('customer', b.customer_id, b.guest_email, 'payment.initiated', 'payment', p.id, b.id,
    jsonb_build_object('reference', p.provider_reference, 'amount_kobo', p.amount_kobo));

  return query select p.id, p.provider_reference, p.amount_kobo, p.currency, b.guest_email, b.reference, b.hold_expires_at;
end;
$$;

-- ---------------------------------------------------------------------
-- THE confirmation path. Called only with a payment that has been
-- verified (provider API or staff). Idempotent and atomic.
-- Returns an outcome code.
-- ---------------------------------------------------------------------
create function app.apply_verified_payment(
  p_payment_id uuid,
  p_provider_transaction_id text,
  p_paid_at timestamptz,
  p_received_amount_kobo bigint,
  p_currency text,
  p_actor_type public.actor_type,
  p_actor_id uuid,
  p_actor_label text
)
returns text
language plpgsql
set search_path = public, app, pg_temp
as $$
declare
  p public.payments;
  b public.bookings;
  v_unit uuid;
  v_outcome text;
  v_refund_reason text;
begin
  select * into p from public.payments where id = p_payment_id for update;
  if not found then
    raise exception 'Payment not found' using errcode = 'EL006';
  end if;
  select * into b from public.bookings where id = p.booking_id for update;

  -- Idempotency: already counted.
  if p.status = 'succeeded' then
    return 'already_processed';
  end if;
  if p.status not in ('initiated', 'pending_verification', 'failed') then
    raise exception 'Payment % cannot be applied (status %)', p.provider_reference, p.status using errcode = 'EL005';
  end if;

  -- Amount and currency must match exactly what we asked for.
  if p_received_amount_kobo is distinct from p.amount_kobo or upper(coalesce(p_currency, '')) <> p.currency then
    update public.payments set
      status = 'rejected', failure_reason = 'amount_or_currency_mismatch',
      received_amount_kobo = p_received_amount_kobo,
      provider_transaction_id = coalesce(p_provider_transaction_id, provider_transaction_id)
    where id = p.id;
    if b.status in ('PAYMENT_INITIATED', 'PAYMENT_VERIFICATION') then
      perform app.transition_booking(b.id, 'PAYMENT_FAILED', p_actor_type, p_actor_id, p_actor_label,
        'Payment amount or currency did not match');
    end if;
    perform app.audit(p_actor_type, p_actor_id, p_actor_label, 'payment.amount_mismatch', 'payment', p.id, b.id,
      jsonb_build_object('expected_kobo', p.amount_kobo, 'received_kobo', p_received_amount_kobo,
                         'currency', p_currency));
    perform app.notify(b.id, 'staff', 'staff_payment_mismatch',
      jsonb_build_object('payment_reference', p.provider_reference, 'expected_kobo', p.amount_kobo,
                         'received_kobo', p_received_amount_kobo),
      'email', p.provider_reference);
    return 'amount_mismatch';
  end if;

  update public.payments set
    status = 'succeeded', paid_at = coalesce(p_paid_at, now()),
    provider_transaction_id = coalesce(p_provider_transaction_id, provider_transaction_id),
    received_amount_kobo = p_received_amount_kobo, failure_reason = null
  where id = p.id;
  perform app.audit(p_actor_type, p_actor_id, p_actor_label, 'payment.succeeded', 'payment', p.id, b.id,
    jsonb_build_object('reference', p.provider_reference, 'amount_kobo', p.amount_kobo,
                       'transaction_id', p_provider_transaction_id));

  if b.status in ('PENDING', 'PAYMENT_INITIATED', 'PAYMENT_FAILED', 'PAYMENT_VERIFICATION') then
    -- The booking still occupies its apartment, so the dates are guaranteed ours.
    if b.status <> 'PAYMENT_VERIFICATION' then
      perform app.transition_booking(b.id, 'PAYMENT_VERIFICATION', p_actor_type, p_actor_id, p_actor_label);
    end if;
    update public.payments set applied = true where id = p.id;
    update public.bookings set
      paid_after_hold_expired = (b.status <> 'PAYMENT_VERIFICATION' and b.hold_expires_at < now()),
      confirmation_number = app.new_confirmation_number(),
      hold_expires_at = null
    where id = b.id;
    perform app.transition_booking(b.id, 'CONFIRMED', p_actor_type, p_actor_id, p_actor_label, 'Payment verified');
    v_outcome := 'confirmed';

  elsif b.status in ('EXPIRED', 'CANCELLED') then
    -- Late payment: try to get the dates back, never overbook.
    if b.check_in < app.today() then
      v_refund_reason := 'Paid after hold expired; check-in date has passed';
    else
      perform app.lock_category(b.category_id);
      perform app.expire_stale_holds(b.category_id);
      v_unit := app.find_free_unit(b.category_id, b.check_in, b.check_out);
      if v_unit is null then
        v_refund_reason := 'Paid after hold expired; apartment no longer available';
      end if;
    end if;

    if v_refund_reason is null then
      update public.bookings set unit_id = v_unit where id = b.id;
      update public.payments set applied = true where id = p.id;
      perform app.transition_booking(b.id, 'PAYMENT_VERIFICATION', p_actor_type, p_actor_id, p_actor_label,
        'Late payment: dates still available');
      update public.bookings set
        paid_after_hold_expired = true,
        confirmation_number = app.new_confirmation_number(),
        hold_expires_at = null
      where id = b.id;
      perform app.transition_booking(b.id, 'CONFIRMED', p_actor_type, p_actor_id, p_actor_label, 'Payment verified (late)');
      v_outcome := 'confirmed_after_expiry';
    else
      perform app.transition_booking(b.id, 'REFUND_PENDING', p_actor_type, p_actor_id, p_actor_label, v_refund_reason);
      insert into public.refunds (booking_id, payment_id, amount_kobo, reason)
      values (b.id, p.id, p.amount_kobo, v_refund_reason);
      v_outcome := 'refund_pending_unavailable';
    end if;

  else
    -- Booking already paid/settled: this is a second payment. Refund it.
    insert into public.refunds (booking_id, payment_id, amount_kobo, reason)
    values (b.id, p.id, p.amount_kobo, 'Duplicate payment for an already-paid booking');
    v_outcome := 'refund_pending_duplicate_payment';
  end if;

  if v_outcome like 'confirmed%' then
    perform app.notify(b.id, 'customer', 'payment_successful');
    perform app.notify(b.id, 'customer', 'reservation_confirmed');
    perform app.notify(b.id, 'staff', 'staff_payment_received');
    perform app.notify(b.id, 'staff', 'staff_booking_confirmed');
  else
    perform app.notify(b.id, 'customer', 'payment_received_refund_pending',
      jsonb_build_object('payment_reference', p.provider_reference), 'email', p.provider_reference);
    perform app.notify(b.id, 'staff', 'staff_refund_required',
      jsonb_build_object('payment_reference', p.provider_reference, 'outcome', v_outcome),
      'email', p.provider_reference);
  end if;

  return v_outcome;
end;
$$;

-- ---------------------------------------------------------------------
-- Provider (Paystack) events. The Edge Function must have verified the
-- webhook signature AND re-fetched the transaction from Paystack before
-- calling this. Event insert + payment processing are one transaction,
-- so a crash can never leave a half-processed event.
-- ---------------------------------------------------------------------
create function app.process_provider_payment(
  p_provider text, p_event_key text, p_event_type text, p_provider_reference text,
  p_amount_kobo bigint, p_currency text, p_provider_transaction_id text, p_paid_at timestamptz,
  p_payload jsonb default '{}'::jsonb
)
returns text
language plpgsql
set search_path = public, app, pg_temp
as $$
declare
  v_event uuid;
  p public.payments;
  v_outcome text;
begin
  insert into public.payment_events (provider, event_key, event_type, provider_reference, payload)
  values (p_provider, p_event_key, p_event_type, p_provider_reference, coalesce(p_payload, '{}'::jsonb))
  on conflict (provider, event_key) do nothing
  returning id into v_event;

  if v_event is null then
    return 'duplicate_event';
  end if;

  select * into p from public.payments where provider_reference = p_provider_reference and method = 'paystack';
  if not found then
    v_outcome := 'unknown_reference';
    perform app.audit('provider', null, p_provider, 'payment.unknown_reference', 'payment_event', v_event, null,
      jsonb_build_object('reference', p_provider_reference, 'amount_kobo', p_amount_kobo));
  else
    v_outcome := app.apply_verified_payment(p.id, p_provider_transaction_id, p_paid_at, p_amount_kobo,
                                             p_currency, 'provider', null, p_provider);
  end if;

  update public.payment_events set outcome = v_outcome, processed_at = now() where id = v_event;
  return v_outcome;
end;
$$;

-- A verified failed/abandoned charge. The hold keeps running so the
-- customer can retry until it expires.
create function app.process_provider_failure(
  p_provider text, p_event_key text, p_event_type text, p_provider_reference text,
  p_reason text, p_payload jsonb default '{}'::jsonb
)
returns text
language plpgsql
set search_path = public, app, pg_temp
as $$
declare
  v_event uuid;
  p public.payments;
  b public.bookings;
begin
  insert into public.payment_events (provider, event_key, event_type, provider_reference, payload)
  values (p_provider, p_event_key, p_event_type, p_provider_reference, coalesce(p_payload, '{}'::jsonb))
  on conflict (provider, event_key) do nothing
  returning id into v_event;
  if v_event is null then
    return 'duplicate_event';
  end if;

  select * into p from public.payments where provider_reference = p_provider_reference for update;
  if not found then
    update public.payment_events set outcome = 'unknown_reference', processed_at = now() where id = v_event;
    return 'unknown_reference';
  end if;
  if p.status <> 'initiated' then
    update public.payment_events set outcome = 'ignored_' || p.status, processed_at = now() where id = v_event;
    return 'ignored';
  end if;

  update public.payments set status = 'failed', failure_reason = left(coalesce(p_reason, 'failed'), 300) where id = p.id;
  select * into b from public.bookings where id = p.booking_id for update;
  if b.status = 'PAYMENT_INITIATED' then
    perform app.transition_booking(b.id, 'PAYMENT_FAILED', 'provider', null, p_provider, p_reason);
  end if;
  perform app.audit('provider', null, p_provider, 'payment.failed', 'payment', p.id, b.id,
    jsonb_build_object('reference', p.provider_reference, 'reason', p_reason));
  update public.payment_events set outcome = 'payment_failed', processed_at = now() where id = v_event;
  return 'payment_failed';
end;
$$;

-- ---------------------------------------------------------------------
-- Manual bank transfer (fallback). The customer's claim and any uploaded
-- receipt are recorded but NEVER confirm anything by themselves.
-- ---------------------------------------------------------------------
create function app.submit_transfer_claim(
  p_reference text, p_token text, p_transfer_reference text, p_evidence_path text default null
)
returns table (payment_reference text, amount_kobo bigint, verify_by timestamptz)
language plpgsql
set search_path = public, app, pg_temp
as $$
#variable_conflict use_column
declare
  b public.bookings := app.booking_for_customer(p_reference, p_token);
  p public.payments;
  v_deadline timestamptz := now() + make_interval(hours => (app.settings()).transfer_verification_hours);
begin
  select * into b from public.bookings where id = b.id for update;
  if b.status not in ('PENDING', 'PAYMENT_INITIATED', 'PAYMENT_FAILED') then
    raise exception 'This booking is not awaiting payment (status %)', b.status using errcode = 'EL005';
  end if;
  if b.hold_expires_at < now() then
    raise exception 'Your hold on these dates has expired. Please start again.' using errcode = 'EL009';
  end if;
  if p_transfer_reference is null or char_length(trim(p_transfer_reference)) not between 3 and 100 then
    raise exception 'Enter the transfer reference from your bank' using errcode = 'EL010';
  end if;

  insert into public.payments (booking_id, method, provider_reference, amount_kobo, currency, status,
                               customer_transfer_reference, evidence_path)
  values (b.id, 'bank_transfer_manual', b.reference || '-T' || app.random_code(5), b.total_kobo, b.currency,
          'pending_verification', trim(p_transfer_reference), p_evidence_path)
  returning * into p;

  perform app.transition_booking(b.id, 'PAYMENT_VERIFICATION', 'customer', b.customer_id, b.guest_email,
    'Bank transfer reported by customer', jsonb_build_object('payment_reference', p.provider_reference));
  -- Verification holds don't auto-expire; this is the staff deadline shown on the dashboard.
  update public.bookings set hold_expires_at = v_deadline where id = b.id;

  perform app.audit('customer', b.customer_id, b.guest_email, 'payment.transfer_claimed', 'payment', p.id, b.id,
    jsonb_build_object('customer_reference', p.customer_transfer_reference, 'has_evidence', p_evidence_path is not null));
  perform app.notify(b.id, 'staff', 'staff_transfer_awaiting_verification');
  perform app.notify(b.id, 'customer', 'payment_pending');

  return query select p.provider_reference, p.amount_kobo, v_deadline;
end;
$$;
