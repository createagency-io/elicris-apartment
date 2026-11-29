// Shared helpers for the database test suite.
// Tests run against a real PostgreSQL server (see tests/db/README.md).
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import pg from "pg";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const TEMPLATE_DB = "elicris_test_template";

export const pgConfig = (database = "postgres") => ({
  host: process.env.TEST_PG_HOST ?? "/tmp",
  port: Number(process.env.TEST_PG_PORT ?? 54329),
  user: process.env.TEST_PG_USER ?? "postgres",
  password: process.env.TEST_PG_PASSWORD,
  database,
});

async function admin(fn) {
  const c = new pg.Client(pgConfig());
  await c.connect();
  try {
    return await fn(c);
  } finally {
    await c.end();
  }
}

/** Builds the template database: Supabase shim + every migration + seed. */
export async function buildTemplate() {
  await admin(async (c) => {
    await c.query(`drop database if exists ${TEMPLATE_DB} with (force)`);
    await c.query(`create database ${TEMPLATE_DB}`);
  });
  const db = new pg.Client(pgConfig(TEMPLATE_DB));
  await db.connect();
  try {
    const files = [
      join(root, "tests/db/supabase-shim.sql"),
      ...readdirSync(join(root, "supabase/migrations"))
        .filter((f) => f.endsWith(".sql"))
        .sort()
        .map((f) => join(root, "supabase/migrations", f)),
      join(root, "supabase/seed.sql"),
    ];
    for (const f of files) await db.query(readFileSync(f, "utf8"));
  } finally {
    await db.end();
  }
}

/** A brand-new database cloned from the template, for one test group. */
export async function freshDb() {
  const name = `elicris_t_${randomUUID().replaceAll("-", "").slice(0, 12)}`;
  await admin((c) => c.query(`create database ${name} template ${TEMPLATE_DB}`));
  const pool = new pg.Pool({ ...pgConfig(name), max: 20 });
  return {
    pool,
    q: (text, params) => pool.query(text, params),
    one: async (text, params) => (await pool.query(text, params)).rows[0],
    async drop() {
      await pool.end();
      await admin((c) => c.query(`drop database if exists ${name} with (force)`));
    },
  };
}

/** ISO date string `days` from today (Lagos ≈ UTC+1; tests use ≥2 days ahead). */
export const day = (days) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/** Creates a hold; returns { booking_id, reference, access_token, total_kobo, ... }. */
export async function hold(db, opts = {}) {
  const {
    category = "studio", checkIn = day(10), checkOut = day(13), guests = 2,
    name = "Ada Guest", email = `guest-${randomUUID().slice(0, 8)}@example.com`, phone = "+2348000000000",
  } = opts;
  return db.one(
    "select * from app.create_booking_hold($1, $2, $3, $4, $5, $6, $7, null)",
    [category, checkIn, checkOut, guests, name, email, phone],
  );
}

export const status = async (db, bookingId) =>
  (await db.one("select status from public.bookings where id = $1", [bookingId])).status;

/** Expects a promise to reject with a Postgres SQLSTATE. */
export async function rejectsWith(promise, code) {
  try {
    await promise;
  } catch (e) {
    if (e.code === code) return e;
    throw new Error(`Expected SQLSTATE ${code}, got ${e.code}: ${e.message}`);
  }
  throw new Error(`Expected SQLSTATE ${code}, but the call succeeded`);
}

/** Creates a staff member (auth user + staff_members row). */
export async function makeStaff(db, role) {
  const id = randomUUID();
  await db.q("insert into auth.users (id, email) values ($1, $2)", [id, `${role}-${id.slice(0, 6)}@elicris.test`]);
  if (role !== "none") {
    await db.q("insert into public.staff_members (user_id, full_name, email, role) values ($1, $2, $3, $4)",
      [id, `Test ${role}`, `${role}-${id.slice(0, 6)}@elicris.test`, role]);
  }
  return id;
}

/**
 * Runs SQL exactly as the Supabase API would for a signed-in user
 * (role `authenticated`, JWT `sub` = userId) or for an anonymous visitor.
 */
export async function asUser(db, userId, sql, params = []) {
  const client = await db.pool.connect();
  try {
    await client.query("begin");
    if (userId === "anon") {
      await client.query("set local role anon");
    } else {
      await client.query("set local role authenticated");
      await client.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: userId, role: "authenticated" })]);
    }
    const res = await client.query(sql, params);
    await client.query("commit");
    return res;
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

/** Simulates a Paystack charge.success already verified by the Edge Function. */
export const paystackSuccess = (db, reference, amountKobo, eventKey = `evt-${randomUUID()}`, currency = "NGN") =>
  db.one(
    "select app.process_provider_payment('paystack', $1, 'charge.success', $2, $3, $4, $5, now(), '{}'::jsonb) as outcome",
    [eventKey, reference, amountKobo, currency, `txn-${randomUUID().slice(0, 8)}`],
  ).then((r) => r.outcome);
