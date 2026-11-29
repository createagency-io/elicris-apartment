// Payment lifecycle: only verified payments confirm bookings, exactly once.
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { freshDb, hold, day, status, rejectsWith, paystackSuccess } from "./helpers.mjs";

const startPayment = (db, h) =>
  db.one("select * from app.start_online_payment($1, $2)", [h.reference, h.access_token]);

describe("online payments (Paystack)", () => {
  let db;
  before(async () => (db = await freshDb()));
  after(() => db.drop());

  test("1. successful payment confirms the booking and issues a confirmation number", async () => {
    const h = await hold(db);
    const p = await startPayment(db, h);
    assert.equal(await status(db, h.booking_id), "PAYMENT_INITIATED");
    assert.equal(Number(p.amount_kobo), Number(h.total_kobo));

    const outcome = await paystackSuccess(db, p.provider_reference, Number(p.amount_kobo));
    assert.equal(outcome, "confirmed");

    const b = await db.one("select status, confirmation_number, hold_expires_at, confirmed_at from public.bookings where id = $1", [h.booking_id]);
    assert.equal(b.status, "CONFIRMED");
    assert.match(b.confirmation_number, /^ELC-\d{6}-[A-Z2-9]{4}$/);
    assert.equal(b.hold_expires_at, null);
    assert.ok(b.confirmed_at);

    // the status went through verification before confirmation
    const { rows: trail } = await db.q("select details->>'to' as to from public.audit_logs where booking_id = $1 and action = 'booking.status_changed' order by id", [h.booking_id]);
    assert.deepEqual(trail.map((r) => r.to), ["PAYMENT_INITIATED", "PAYMENT_VERIFICATION", "CONFIRMED"]);

    const { rows: notes } = await db.q("select audience, template from public.notifications where booking_id = $1 order by template", [h.booking_id]);
    const templates = notes.map((n) => `${n.audience}:${n.template}`);
    for (const t of ["customer:booking_initiated", "customer:payment_successful", "customer:reservation_confirmed",
                     "staff:staff_payment_received", "staff:staff_booking_confirmed"]) {
      assert.ok(templates.includes(t), `queued ${t}`);
    }
  });

  test("2. a failed payment does not confirm; the customer can retry within the hold", async () => {
    const h = await hold(db, { checkIn: day(20), checkOut: day(21) });
    const p1 = await startPayment(db, h);
    const r = await db.one("select app.process_provider_failure('paystack', 'evt-fail-1', 'charge.failed', $1, 'Insufficient funds') as o", [p1.provider_reference]);
    assert.equal(r.o, "payment_failed");
    assert.equal(await status(db, h.booking_id), "PAYMENT_FAILED");

    const p2 = await startPayment(db, h); // retry
    assert.notEqual(p2.provider_reference, p1.provider_reference);
    assert.equal(await paystackSuccess(db, p2.provider_reference, Number(p2.amount_kobo)), "confirmed");
  });

  test("3. a duplicate webhook is processed exactly once", async () => {
    const h = await hold(db, { checkIn: day(30), checkOut: day(31) });
    const p = await startPayment(db, h);
    assert.equal(await paystackSuccess(db, p.provider_reference, Number(p.amount_kobo), "evt-dup"), "confirmed");
    assert.equal(await paystackSuccess(db, p.provider_reference, Number(p.amount_kobo), "evt-dup"), "duplicate_event");
    // a different event about the same charge (e.g. a manual re-verify) is also harmless
    assert.equal(await paystackSuccess(db, p.provider_reference, Number(p.amount_kobo), "evt-other"), "already_processed");

    const counts = await db.one(`select
      (select count(*)::int from public.payments where booking_id = $1 and status = 'succeeded') as paid,
      (select count(*)::int from public.notifications where booking_id = $1 and template = 'reservation_confirmed') as mails,
      (select count(*)::int from public.payment_events where event_key = 'evt-dup') as events`, [h.booking_id]);
    assert.deepEqual(counts, { paid: 1, mails: 1, events: 1 });
  });

  test("4. a payment for the wrong amount or currency is rejected", async () => {
    const h = await hold(db, { checkIn: day(40), checkOut: day(41) });
    const p = await startPayment(db, h);
    assert.equal(await paystackSuccess(db, p.provider_reference, Number(p.amount_kobo) - 100), "amount_mismatch");
    assert.equal(await status(db, h.booking_id), "PAYMENT_FAILED");
    const pay = await db.one("select status, failure_reason from public.payments where provider_reference = $1", [p.provider_reference]);
    assert.equal(pay.status, "rejected");

    const h2 = await hold(db, { checkIn: day(42), checkOut: day(43) });
    const p2 = await startPayment(db, h2);
    assert.equal(await paystackSuccess(db, p2.provider_reference, Number(p2.amount_kobo), undefined, "USD"), "amount_mismatch");
    assert.notEqual(await status(db, h2.booking_id), "CONFIRMED");
    const alert = await db.one("select count(*)::int as n from public.notifications where booking_id = $1 and template = 'staff_payment_mismatch'", [h2.booking_id]);
    assert.equal(alert.n, 1, "staff are alerted");
  });

  test("5. an unknown transaction reference changes nothing", async () => {
    const before = await db.one("select count(*)::int as n from public.bookings where status = 'CONFIRMED'");
    assert.equal(await paystackSuccess(db, "ELA-NOPE00-PXXXXX", 8_000_000), "unknown_reference");
    const after = await db.one("select count(*)::int as n from public.bookings where status = 'CONFIRMED'");
    assert.equal(after.n, before.n);
  });

  test("returning to a 'success' page does nothing on its own: only processed payments confirm", async () => {
    const h = await hold(db, { checkIn: day(45), checkOut: day(46) });
    await startPayment(db, h);
    const view = await db.one("select app.customer_booking_view($1, $2) as v", [h.reference, h.access_token]);
    assert.equal(view.v.status, "PAYMENT_INITIATED");
    assert.equal(view.v.confirmationNumber, null);
  });
});

describe("late and duplicate payments", () => {
  let db;
  before(async () => (db = await freshDb()));
  after(() => db.drop());

  test("paid after the hold expired, dates still free → confirmed", async () => {
    const h = await hold(db, { category: "two-bedroom", checkIn: day(10), checkOut: day(12) });
    const p = await startPayment(db, h);
    await db.q("update public.bookings set hold_expires_at = now() - interval '5 minutes' where id = $1", [h.booking_id]);
    await db.q("select app.expire_stale_holds()");
    assert.equal(await status(db, h.booking_id), "EXPIRED");

    assert.equal(await paystackSuccess(db, p.provider_reference, Number(p.amount_kobo)), "confirmed_after_expiry");
    const b = await db.one("select status, paid_after_hold_expired from public.bookings where id = $1", [h.booking_id]);
    assert.equal(b.status, "CONFIRMED");
    assert.equal(b.paid_after_hold_expired, true);
  });

  test("paid after the hold expired and the apartment was taken → refund, never overbooked", async () => {
    const late = await hold(db, { category: "one-bedroom", checkIn: day(20), checkOut: day(22) });
    const p = await startPayment(db, late);
    await db.q("update public.bookings set hold_expires_at = now() - interval '5 minutes' where id = $1", [late.booking_id]);
    // both one-bedroom units are taken by other guests meanwhile
    await hold(db, { category: "one-bedroom", checkIn: day(20), checkOut: day(22) });
    await hold(db, { category: "one-bedroom", checkIn: day(21), checkOut: day(23) });
    assert.equal(await status(db, late.booking_id), "EXPIRED");

    assert.equal(await paystackSuccess(db, p.provider_reference, Number(p.amount_kobo)), "refund_pending_unavailable");
    assert.equal(await status(db, late.booking_id), "REFUND_PENDING");
    const r = await db.one("select amount_kobo, status from public.refunds where booking_id = $1", [late.booking_id]);
    assert.equal(Number(r.amount_kobo), Number(p.amount_kobo));
    assert.equal(r.status, "pending");
    const overlap = await db.one(`select count(*)::int as n from public.bookings b join public.apartment_categories c on c.id = b.category_id
      where c.slug = 'one-bedroom' and b.stay && daterange($1::date, $2::date) and app.occupies_inventory(b.status)`, [day(20), day(23)]);
    assert.equal(overlap.n, 2);
  });

  test("paying twice (two payment tabs) confirms once and refunds the second payment", async () => {
    const h = await hold(db, { checkIn: day(30), checkOut: day(31) });
    const p1 = await startPayment(db, h);
    const p2 = await startPayment(db, h); // second tab
    assert.equal(await paystackSuccess(db, p1.provider_reference, Number(p1.amount_kobo)), "confirmed");
    assert.equal(await paystackSuccess(db, p2.provider_reference, Number(p2.amount_kobo)), "refund_pending_duplicate_payment");

    assert.equal(await status(db, h.booking_id), "CONFIRMED");
    const pays = await db.q("select provider_reference, status, applied from public.payments where booking_id = $1 order by created_at", [h.booking_id]);
    assert.deepEqual(pays.rows.map((r) => [r.status, r.applied]), [["succeeded", true], ["succeeded", false]]);
    const r = await db.one("select payment_id, reason from public.refunds where booking_id = $1", [h.booking_id]);
    assert.match(r.reason, /Duplicate payment/);
  });
});

describe("manual bank transfer", () => {
  let db;
  before(async () => (db = await freshDb()));
  after(() => db.drop());

  test("7. a reported transfer (with receipt) never confirms on its own", async () => {
    const h = await hold(db);
    const t = await db.one("select * from app.submit_transfer_claim($1, $2, 'GTB-REF-123', 'receipts/abc.jpg')", [h.reference, h.access_token]);
    assert.match(t.payment_reference, /-T[A-Z2-9]{5}$/);
    assert.equal(await status(db, h.booking_id), "PAYMENT_VERIFICATION");
    const pay = await db.one("select status from public.payments where provider_reference = $1", [t.payment_reference]);
    assert.equal(pay.status, "pending_verification");
    // the verification hold never auto-expires
    await db.q("update public.bookings set hold_expires_at = now() - interval '1 day' where id = $1", [h.booking_id]);
    await db.q("select app.expire_stale_holds()");
    assert.equal(await status(db, h.booking_id), "PAYMENT_VERIFICATION");
  });

  test("a transfer can't be reported on an expired hold", async () => {
    const h = await hold(db, { checkIn: day(15), checkOut: day(16) });
    await db.q("update public.bookings set hold_expires_at = now() - interval '1 minute' where id = $1", [h.booking_id]);
    await rejectsWith(db.q("select * from app.submit_transfer_claim($1, $2, 'REF-1', null)", [h.reference, h.access_token]), "EL009");
  });
});
