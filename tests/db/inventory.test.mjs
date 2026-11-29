// Availability, holds, expiry and double-booking prevention.
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { freshDb, hold, day, status, rejectsWith, makeStaff, asUser, pgConfig } from "./helpers.mjs";

describe("availability & holds", () => {
  let db;
  before(async () => (db = await freshDb()));
  after(() => db.drop());

  test("availability lists each category with nights and total price", async () => {
    const { rows } = await db.q("select * from app.availability($1, $2, 2)", [day(20), day(23)]);
    const studio = rows.find((r) => r.slug === "studio");
    assert.equal(studio.units_total, 2);
    assert.equal(studio.units_available, 2);
    assert.equal(studio.nights, 3);
    assert.equal(Number(studio.total_kobo), 3 * 8_000_000); // 3 × ₦80,000
  });

  test("invalid dates and guest counts are rejected", async () => {
    await rejectsWith(db.q("select * from app.availability($1, $2, 2)", [day(-1), day(2)]), "EL001"); // past
    await rejectsWith(db.q("select * from app.availability($1, $2, 2)", [day(5), day(5)]), "EL001"); // 0 nights
    await rejectsWith(db.q("select * from app.availability($1, $2, 2)", [day(5), day(80)]), "EL001"); // > max nights
    await rejectsWith(hold(db, { guests: 3 }), "EL002"); // studio sleeps 2
    await rejectsWith(hold(db, { category: "penthouse" }), "EL004");
    await rejectsWith(hold(db, { email: "not-an-email" }), "EL010");
    await rejectsWith(hold(db, { phone: "12" }), "EL010");
  });

  test("a hold returns a one-time secret and reduces availability", async () => {
    const h = await hold(db, { checkIn: day(30), checkOut: day(32) });
    assert.match(h.reference, /^ELA-[A-Z2-9]{6}$/);
    assert.equal(h.access_token.length, 64);
    const stored = await db.one("select access_token_hash, status from public.bookings where id = $1", [h.booking_id]);
    assert.equal(stored.status, "PENDING");
    assert.notEqual(stored.access_token_hash.toString("hex"), h.access_token); // only the hash is stored
    const { rows } = await db.q("select units_available from app.availability($1, $2, 1) where slug = 'studio'", [day(30), day(32)]);
    assert.equal(rows[0].units_available, 1);
  });

  test("the category sells out: no third booking on two units", async () => {
    await hold(db, { checkIn: day(40), checkOut: day(43) });
    await hold(db, { checkIn: day(41), checkOut: day(44) }); // overlaps → takes the second unit
    await rejectsWith(hold(db, { checkIn: day(42), checkOut: day(45) }), "EL003");
  });

  test("back-to-back stays are allowed (check-out day = next check-in day)", async () => {
    await hold(db, { checkIn: day(50), checkOut: day(52) });
    await hold(db, { checkIn: day(50), checkOut: day(52) });
    const next = await hold(db, { checkIn: day(52), checkOut: day(54) });
    assert.ok(next.reference);
  });

  test("the database itself refuses overlapping bookings, even bypassing the app", async () => {
    const h = await hold(db, { category: "two-bedroom", checkIn: day(60), checkOut: day(63) });
    // copy the row with the same unit and overlapping dates directly in SQL
    await rejectsWith(db.q(`
      insert into public.bookings (reference, category_id, unit_id, customer_id, guest_name, guest_email, guest_phone,
                                   guests, check_in, check_out, nightly_rate_kobo, total_kobo, hold_expires_at, access_token_hash)
      select 'ELA-DIRECT', category_id, unit_id, customer_id, guest_name, guest_email, guest_phone,
             guests, check_in + 1, check_out + 1, nightly_rate_kobo, total_kobo, now() + interval '1 hour', '\\x00'
      from public.bookings where id = $1`, [h.booking_id]), "23P01"); // exclusion_violation
  });
});

describe("hold expiry", () => {
  let db;
  before(async () => (db = await freshDb()));
  after(() => db.drop());

  test("an expired hold frees the dates and is marked EXPIRED when someone else books", async () => {
    const a = await hold(db, { checkIn: day(10), checkOut: day(12) });
    const b = await hold(db, { checkIn: day(10), checkOut: day(12) });
    await rejectsWith(hold(db, { checkIn: day(10), checkOut: day(12) }), "EL003");

    await db.q("update public.bookings set hold_expires_at = now() - interval '1 minute' where id = $1", [a.booking_id]);
    const { rows } = await db.q("select units_available from app.availability($1, $2, 1) where slug = 'studio'", [day(10), day(12)]);
    assert.equal(rows[0].units_available, 1, "availability ignores a hold that ran out");

    const c = await hold(db, { checkIn: day(10), checkOut: day(12) });
    assert.ok(c.reference);
    assert.equal(await status(db, a.booking_id), "EXPIRED");
    assert.equal(await status(db, b.booking_id), "PENDING");
  });

  test("the every-minute sweep expires holds and logs it", async () => {
    const a = await hold(db, { category: "one-bedroom", checkIn: day(20), checkOut: day(21) });
    await db.q("update public.bookings set hold_expires_at = now() - interval '1 second' where id = $1", [a.booking_id]);
    const { expired } = await db.one("select app.expire_stale_holds() as expired");
    assert.ok(expired >= 1);
    assert.equal(await status(db, a.booking_id), "EXPIRED");
    const log = await db.one("select actor_label, details from public.audit_logs where booking_id = $1 and action = 'booking.status_changed' order by id desc limit 1", [a.booking_id]);
    assert.equal(log.actor_label, "hold-expiry");
    assert.equal(log.details.to, "EXPIRED");
  });

  test("a customer can release their own unpaid hold", async () => {
    const a = await hold(db, { category: "two-bedroom", checkIn: day(30), checkOut: day(31) });
    await db.q("select app.release_hold($1, $2)", [a.reference, a.access_token]);
    assert.equal(await status(db, a.booking_id), "CANCELLED");
  });
});

describe("two customers booking the last apartment at the same moment", () => {
  let db;
  before(async () => (db = await freshDb()));
  after(() => db.drop());

  test("exactly one of 12 simultaneous requests wins the last unit", async () => {
    // Use up one of the two studios first.
    await hold(db, { checkIn: day(70), checkOut: day(73) });

    // 12 separate connections, released together.
    const clients = await Promise.all(Array.from({ length: 12 }, async () => {
      const c = new pg.Client(pgConfig(db.pool.options.database));
      await c.connect();
      return c;
    }));
    try {
      const results = await Promise.allSettled(clients.map((c, i) =>
        c.query("select * from app.create_booking_hold('studio', $1, $2, 2, 'Racer', $3, '+2348000000000', null)",
          [day(71), day(74), `racer${i}@example.com`])));
      const wins = results.filter((r) => r.status === "fulfilled");
      const losses = results.filter((r) => r.status === "rejected");
      assert.equal(wins.length, 1, "only one booking may succeed");
      assert.ok(losses.every((r) => r.reason.code === "EL003"), "the rest are told it's sold out");
    } finally {
      await Promise.all(clients.map((c) => c.end()));
    }

    const { rows } = await db.q(`
      select count(*)::int as n from public.bookings
      where category_id = (select id from public.apartment_categories where slug = 'studio')
        and stay && daterange($1::date, $2::date) and app.occupies_inventory(status)`, [day(70), day(74)]);
    assert.equal(rows[0].n, 2, "two studios, two bookings, never three");
  });
});

describe("availability blocks", () => {
  let db, manager, unitId;
  before(async () => {
    db = await freshDb();
    manager = await makeStaff(db, "manager");
    unitId = (await db.one("select u.id from public.apartment_units u join public.apartment_categories c on c.id = u.category_id where c.slug = 'one-bedroom' order by u.label limit 1")).id;
  });
  after(() => db.drop());

  test("blocked dates are not bookable", async () => {
    await asUser(db, manager, "select public.staff_block_dates($1, $2, $3, 'Maintenance')", [unitId, day(10), day(15)]);
    const { rows } = await db.q("select units_available from app.availability($1, $2, 1) where slug = 'one-bedroom'", [day(11), day(12)]);
    assert.equal(rows[0].units_available, 1);
    await hold(db, { category: "one-bedroom", checkIn: day(11), checkOut: day(12) }); // goes to the other unit
    await rejectsWith(hold(db, { category: "one-bedroom", checkIn: day(11), checkOut: day(12) }), "EL003");
  });

  test("the database refuses a booking written straight over a block", async () => {
    await rejectsWith(db.q(`
      insert into public.bookings (reference, category_id, unit_id, customer_id, guest_name, guest_email, guest_phone,
                                   guests, check_in, check_out, nightly_rate_kobo, total_kobo, hold_expires_at, access_token_hash)
      select 'ELA-BLOCKD', u.category_id, u.id, (select id from public.customers limit 1), 'X', 'x@example.com', '+2348000000000',
             1, $2::date, $3::date, 100, 100, now() + interval '1 hour', '\\x00'
      from public.apartment_units u where u.id = $1`, [unitId, day(12), day(13)]), "EL003");
  });

  test("dates that are already booked cannot be blocked", async () => {
    const b = await hold(db, { category: "one-bedroom", checkIn: day(20), checkOut: day(22) });
    const bookedUnit = (await db.one("select unit_id from public.bookings where id = $1", [b.booking_id])).unit_id;
    await rejectsWith(asUser(db, manager, "select public.staff_block_dates($1, $2, $3, 'Owner stay')", [bookedUnit, day(21), day(23)]), "EL003");
  });
});
