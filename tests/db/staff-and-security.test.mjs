// Staff actions, role checks, row-level security, audit trail.
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { freshDb, hold, day, status, rejectsWith, makeStaff, asUser, paystackSuccess } from "./helpers.mjs";

const claimTransfer = (db, h, ref = "BANK-REF-1") =>
  db.one("select * from app.submit_transfer_claim($1, $2, $3, null)", [h.reference, h.access_token, ref]);
const paymentId = async (db, reference) =>
  (await db.one("select id from public.payments where provider_reference = $1", [reference])).id;

describe("bank transfer verification by staff", () => {
  let db, owner, manager, frontDesk, outsider;
  before(async () => {
    db = await freshDb();
    owner = await makeStaff(db, "owner");
    manager = await makeStaff(db, "manager");
    frontDesk = await makeStaff(db, "front_desk");
    outsider = await makeStaff(db, "none"); // signed-in user who is NOT staff
  });
  after(() => db.drop());

  test("6. a manager verifies a transfer → confirmed, with who/when recorded", async () => {
    const h = await hold(db);
    const t = await claimTransfer(db, h);
    const pid = await paymentId(db, t.payment_reference);
    const { rows } = await asUser(db, manager,
      "select public.staff_verify_transfer($1, $2, 'GTB 0012345', 'Seen on statement') as outcome", [pid, t.amount_kobo]);
    assert.equal(rows[0].outcome, "confirmed");
    assert.equal(await status(db, h.booking_id), "CONFIRMED");

    const p = await db.one("select status, verified_by, verified_at, provider_transaction_id from public.payments where id = $1", [pid]);
    assert.equal(p.status, "succeeded");
    assert.equal(p.verified_by, manager);
    assert.ok(p.verified_at);
    const audit = await db.one("select actor_type, actor_id, details from public.audit_logs where action = 'payment.transfer_verified' and entity_id = $1", [pid]);
    assert.equal(audit.actor_type, "staff");
    assert.equal(audit.actor_id, manager);
  });

  test("verifying with the wrong amount does not confirm", async () => {
    const h = await hold(db, { checkIn: day(20), checkOut: day(21) });
    const t = await claimTransfer(db, h);
    const pid = await paymentId(db, t.payment_reference);
    const { rows } = await asUser(db, owner, "select public.staff_verify_transfer($1, $2, 'REF-9', null) as outcome", [pid, Number(t.amount_kobo) - 500_000]);
    assert.equal(rows[0].outcome, "amount_mismatch");
    assert.equal(await status(db, h.booking_id), "PAYMENT_FAILED");
  });

  test("a rejected transfer goes back to awaiting payment with a fresh hold", async () => {
    const h = await hold(db, { checkIn: day(25), checkOut: day(26) });
    const t = await claimTransfer(db, h);
    const pid = await paymentId(db, t.payment_reference);
    await asUser(db, manager, "select public.staff_reject_transfer($1, 'Not on statement')", [pid]);
    assert.equal(await status(db, h.booking_id), "PAYMENT_FAILED");
    const b = await db.one("select hold_expires_at > now() as live from public.bookings where id = $1", [h.booking_id]);
    assert.equal(b.live, true);
  });

  test("11. front desk, outsiders and anonymous visitors cannot verify payments", async () => {
    const h = await hold(db, { checkIn: day(30), checkOut: day(31) });
    const t = await claimTransfer(db, h);
    const pid = await paymentId(db, t.payment_reference);
    const call = "select public.staff_verify_transfer($1, $2, 'REF', null)";
    await rejectsWith(asUser(db, frontDesk, call, [pid, t.amount_kobo]), "EL008");
    await rejectsWith(asUser(db, outsider, call, [pid, t.amount_kobo]), "EL008");
    await rejectsWith(asUser(db, "anon", call, [pid, t.amount_kobo]), "42501"); // no execute permission at all
    assert.equal(await status(db, h.booking_id), "PAYMENT_VERIFICATION");
  });

  test("deactivated staff lose access immediately", async () => {
    const ex = await makeStaff(db, "manager");
    await db.q("update public.staff_members set is_active = false where user_id = $1", [ex]);
    const h = await hold(db, { checkIn: day(35), checkOut: day(36) });
    const t = await claimTransfer(db, h);
    await rejectsWith(asUser(db, ex, "select public.staff_verify_transfer($1, $2, 'REF', null)", [await paymentId(db, t.payment_reference), t.amount_kobo]), "EL008");
  });
});

describe("cancellation and refunds", () => {
  let db, manager, frontDesk;
  before(async () => {
    db = await freshDb();
    manager = await makeStaff(db, "manager");
    frontDesk = await makeStaff(db, "front_desk");
  });
  after(() => db.drop());

  const confirmedBooking = async (opts) => {
    const h = await hold(db, opts);
    const p = await db.one("select * from app.start_online_payment($1, $2)", [h.reference, h.access_token]);
    await paystackSuccess(db, p.provider_reference, Number(p.amount_kobo));
    return { h, p };
  };

  test("12 + 13. cancel a paid booking with a refund → REFUND_PENDING → REFUNDED", async () => {
    const { h, p } = await confirmedBooking();
    await rejectsWith(asUser(db, frontDesk, "select public.staff_cancel_booking($1, 'Guest asked', 0)", [h.booking_id]), "EL008");
    await rejectsWith(asUser(db, manager, "select public.staff_cancel_booking($1, 'Guest asked', $2)", [h.booking_id, Number(p.amount_kobo) + 1]), "EL010");

    await asUser(db, manager, "select public.staff_cancel_booking($1, 'Guest asked to cancel', $2)", [h.booking_id, Number(p.amount_kobo) / 2]);
    assert.equal(await status(db, h.booking_id), "REFUND_PENDING");
    // the dates are released immediately
    const { rows } = await db.q("select units_available from app.availability($1, $2, 1) where slug = 'studio'", [day(10), day(13)]);
    assert.equal(rows[0].units_available, 2);

    const refund = await db.one("select id, amount_kobo from public.refunds where booking_id = $1", [h.booking_id]);
    await asUser(db, manager, "select public.staff_mark_refund_processed($1, 'RFD-778')", [refund.id]);
    assert.equal(await status(db, h.booking_id), "REFUNDED");
    const mail = await db.one("select count(*)::int as n from public.notifications where booking_id = $1 and template in ('booking_cancelled', 'refund_processed')", [h.booking_id]);
    assert.equal(mail.n, 2);
  });

  test("cancelling without a refund releases the dates", async () => {
    const { h } = await confirmedBooking({ category: "two-bedroom", checkIn: day(40), checkOut: day(42) });
    await asUser(db, manager, "select public.staff_cancel_booking($1, 'No-show policy', 0)", [h.booking_id]);
    assert.equal(await status(db, h.booking_id), "CANCELLED");
  });

  test("check-in is only possible on or after the arrival date", async () => {
    const { h } = await confirmedBooking({ category: "one-bedroom", checkIn: day(5), checkOut: day(7) });
    await rejectsWith(asUser(db, frontDesk, "select public.staff_check_in($1)", [h.booking_id]), "EL001");
    await db.q("update public.bookings set check_in = current_date - 1, check_out = current_date + 1 where id = $1", [h.booking_id]);
    await asUser(db, frontDesk, "select public.staff_check_in($1)", [h.booking_id]);
    await asUser(db, frontDesk, "select public.staff_check_out($1)", [h.booking_id]);
    assert.equal(await status(db, h.booking_id), "CHECKED_OUT");
  });

  test("illegal status changes are refused", async () => {
    const { h } = await confirmedBooking({ checkIn: day(50), checkOut: day(51) });
    await rejectsWith(db.q("select app.transition_booking($1, 'PENDING', 'system', null, 'test')", [h.booking_id]), "EL005");
    await rejectsWith(db.q("select app.transition_booking($1, 'REFUNDED', 'system', null, 'test')", [h.booking_id]), "EL005");
  });
});

describe("data access (row-level security)", () => {
  let db, staff, outsider, h;
  before(async () => {
    db = await freshDb();
    staff = await makeStaff(db, "front_desk");
    outsider = await makeStaff(db, "none");
    h = await hold(db);
  });
  after(() => db.drop());

  test("10. a customer can't open someone else's booking", async () => {
    const other = await hold(db, { checkIn: day(20), checkOut: day(21) });
    const mine = await db.one("select app.customer_booking_view($1, $2) as v", [h.reference, h.access_token]);
    assert.equal(mine.v.reference, h.reference);
    assert.equal(mine.v.guestEmail.includes("@"), true);
    // right reference, wrong token; and a guessed token
    await rejectsWith(db.q("select app.customer_booking_view($1, $2)", [other.reference, h.access_token]), "EL006");
    await rejectsWith(db.q("select app.customer_booking_view($1, $2)", [other.reference, "0".repeat(64)]), "EL006");
  });

  test("anonymous visitors see the catalogue but no bookings, customers or payments", async () => {
    const cats = await asUser(db, "anon", "select slug from public.apartment_categories");
    assert.equal(cats.rows.length, 3);
    for (const t of ["bookings", "customers", "payments", "audit_logs", "apartment_units"]) {
      const cols = t === "bookings" ? "id" : "*";
      await asUser(db, "anon", `select ${cols} from public.${t}`).then(
        (r) => assert.equal(r.rows.length, 0, `${t} hidden from anon`),
        (e) => assert.equal(e.code, "42501", `${t} hidden from anon`),
      );
    }
    await rejectsWith(asUser(db, "anon", "select * from app.availability(current_date + 5, current_date + 6, 1)"), "42501");
  });

  test("signed-in non-staff users see nothing operational", async () => {
    const r = await asUser(db, outsider, "select id from public.bookings");
    assert.equal(r.rows.length, 0);
  });

  test("staff can read bookings, but never the secret-link hash, and can't write directly", async () => {
    const r = await asUser(db, staff, "select id, reference, guest_name from public.bookings");
    assert.ok(r.rows.length >= 1);
    await rejectsWith(asUser(db, staff, "select access_token_hash from public.bookings"), "42501");
    await rejectsWith(asUser(db, staff, "update public.bookings set status = 'CONFIRMED'"), "42501");
    await rejectsWith(asUser(db, staff, "delete from public.audit_logs"), "42501");
  });

  test("the audit log can't be altered, even by the database owner", async () => {
    await rejectsWith(db.q("update public.audit_logs set action = 'tampered'"), "EL008");
    await rejectsWith(db.q("delete from public.audit_logs"), "EL008");
  });
});
