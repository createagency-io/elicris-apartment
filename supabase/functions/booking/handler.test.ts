// Integration tests for the booking Edge Function against real PostgreSQL.
// Prerequisite: `node tests/db/prepare.mjs` (builds the template database).
// Run: npm run test:functions
import { assert, assertEquals, assertMatch } from "@std/assert";
import pg from "pg";
import { createBookingHandler, type Sql } from "./handler.ts";

const ADMIN_URL = Deno.env.get("TEST_PG_URL") ?? "postgresql://postgres@localhost:54329/postgres";
const TEMPLATE = "elicris_test_template";
const BASE = "http://localhost/functions/v1/booking";

const day = (n: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

async function withFreshDb(fn: (dbUrl: string, sql: Sql) => Promise<void>) {
  const name = `elicris_fn_${crypto.randomUUID().replaceAll("-", "").slice(0, 10)}`;
  const admin = new pg.Client({ connectionString: ADMIN_URL });
  await admin.connect();
  await admin.query(`create database ${name} template ${TEMPLATE}`);
  const dbUrl = ADMIN_URL.replace(/\/[^/]*$/, `/${name}`);
  const pool = new pg.Pool({ connectionString: dbUrl, max: 4 });
  // Same calling convention as ctx.postgresAdmin.query: tagged template → bind params.
  const sql: Sql = async (strings, ...values) => {
    const text = strings.reduce((acc, s, i) => acc + s + (i < values.length ? `$${i + 1}` : ""), "");
    return (await pool.query(text, values)).rows;
  };
  try {
    await fn(dbUrl, sql);
  } finally {
    await pool.end();
    await admin.query(`drop database if exists ${name} with (force)`);
    await admin.end();
  }
}

const post = (path: string, body: unknown, ip = "203.0.113.7") =>
  new Request(`${BASE}/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
const get = (path: string, ip = "203.0.113.7") => new Request(`${BASE}/${path}`, { headers: { "x-forwarded-for": ip } });

const guest = (over: Record<string, unknown> = {}) => ({
  category: "studio",
  checkIn: day(10),
  checkOut: day(12),
  guests: 2,
  fullName: "Ada Guest",
  email: `ada-${crypto.randomUUID().slice(0, 6)}@example.com`,
  phone: "+234 800 000 0000",
  ...over,
});

Deno.test("availability: prices and sold-out state", () =>
  withFreshDb(async (_url, sql) => {
    const handle = createBookingHandler(sql);
    const res = await handle(get(`availability?checkIn=${day(10)}&checkOut=${day(13)}&guests=2`));
    assertEquals(res.status, 200);
    const body = await res.json();
    assertEquals(body.nights, 3);
    const studio = body.categories.find((c: { slug: string }) => c.slug === "studio");
    assertEquals(studio.totalKobo, 3 * 8_000_000);
    assertEquals(studio.available, true);
    assertEquals(studio.detailsVerified, false); // placeholders flagged until the owner confirms

    const tooMany = await (await handle(get(`availability?checkIn=${day(10)}&checkOut=${day(13)}&guests=3`))).json();
    assertEquals(tooMany.categories.find((c: { slug: string }) => c.slug === "studio").available, false);
  }));

Deno.test("availability: bad input is a 400 with a readable message", () =>
  withFreshDb(async (_url, sql) => {
    const handle = createBookingHandler(sql);
    for (const q of [`checkIn=2026-02-30&checkOut=${day(3)}`, `checkIn=${day(5)}&checkOut=${day(4)}`, `checkIn=x&checkOut=y`]) {
      const res = await handle(get(`availability?${q}`));
      assertEquals(res.status, 400, q);
      const body = await res.json();
      assertEquals(body.error.code, "invalid_input");
    }
    const past = await handle(get(`availability?checkIn=${day(-3)}&checkOut=${day(-1)}`));
    assertEquals(past.status, 400);
    assertEquals((await past.json()).error.code, "invalid_dates");
  }));

Deno.test("hold → view → release, with a private token", () =>
  withFreshDb(async (_url, sql) => {
    const handle = createBookingHandler(sql);
    const res = await handle(post("holds", guest()));
    assertEquals(res.status, 201);
    const h = await res.json();
    assertMatch(h.reference, /^ELA-[A-Z2-9]{6}$/);
    assertMatch(h.accessToken, /^[0-9a-f]{64}$/);
    assertEquals(h.totalKobo, 2 * 8_000_000);

    const view = await handle(post("view", { reference: h.reference, token: h.accessToken }));
    assertEquals(view.status, 200);
    const b = await view.json();
    assertEquals(b.status, "PENDING");
    assertEquals(b.holdActive, true);
    assert(!("access_token_hash" in b) && !("id" in b), "no internal fields leak");

    const wrong = await handle(post("view", { reference: h.reference, token: "a".repeat(64) }));
    assertEquals(wrong.status, 404);

    assertEquals((await handle(post("release", { reference: h.reference, token: h.accessToken }))).status, 204);
    const again = await (await handle(post("view", { reference: h.reference, token: h.accessToken }))).json();
    assertEquals(again.status, "CANCELLED");
  }));

Deno.test("sold out → 409 with a friendly message; invalid body → 400", () =>
  withFreshDb(async (_url, sql) => {
    const handle = createBookingHandler(sql);
    assertEquals((await handle(post("holds", guest(), "198.51.100.1"))).status, 201);
    assertEquals((await handle(post("holds", guest(), "198.51.100.2"))).status, 201);
    const full = await handle(post("holds", guest(), "198.51.100.3"));
    assertEquals(full.status, 409);
    const body = await full.json();
    assertEquals(body.error.code, "not_available");
    assertMatch(body.error.message, /fully booked/);

    const bad = await handle(post("holds", { ...guest(), email: "nope", extra: "field" }));
    assertEquals(bad.status, 400);
    const tooMany = await handle(post("holds", guest({ guests: 5 })));
    assertEquals(tooMany.status, 400);
    assertEquals((await tooMany.json()).error.code, "too_many_guests");
    assertEquals((await handle(post("holds", "not json"))).status, 400);
  }));

Deno.test("rate limiting per visitor", () =>
  withFreshDb(async (_url, sql) => {
    const handle = createBookingHandler(sql, { limits: { view: [3, 600] } });
    const body = { reference: "ELA-ABCDEF", token: "b".repeat(64) };
    for (let i = 0; i < 3; i++) assertEquals((await handle(post("view", body, "192.0.2.50"))).status, 404);
    const limited = await handle(post("view", body, "192.0.2.50"));
    assertEquals(limited.status, 429);
    await limited.body?.cancel();
    assertEquals((await handle(post("view", body, "192.0.2.51"))).status, 404, "other visitors unaffected");
  }));

Deno.test("unknown routes are 404; internal errors don't leak details", () =>
  withFreshDb(async (_url, sql) => {
    assertEquals((await createBookingHandler(sql)(get("nope"))).status, 404);
    const broken: Sql = () => Promise.reject(Object.assign(new Error("relation secret_table does not exist"), { code: "42P01" }));
    const res = await createBookingHandler(broken)(get(`availability?checkIn=${day(5)}&checkOut=${day(6)}`));
    assertEquals(res.status, 500);
    const text = await res.text();
    assert(!text.includes("secret_table"), "no internal error text in the response");
  }));

Deno.test("deployed entry point: API key required, CORS only for our site", () =>
  withFreshDb(async (dbUrl) => {
    Deno.env.set("SUPABASE_URL", "http://localhost:54321");
    Deno.env.set("SUPABASE_PUBLISHABLE_KEYS", JSON.stringify({ default: "sb_publishable_test_key" }));
    Deno.env.set("SUPABASE_DB_URL", dbUrl);
    Deno.env.set("ALLOWED_ORIGINS", "https://createagency-io.github.io,https://elicris.example");
    const { default: fn } = await import("./index.ts");

    const url = `${BASE}/availability?checkIn=${day(10)}&checkOut=${day(11)}`;
    const noKey = await fn.fetch(new Request(url, { headers: { origin: "https://createagency-io.github.io" } }));
    assertEquals(noKey.status, 401);
    await noKey.body?.cancel();

    const ok = await fn.fetch(new Request(url, {
      headers: { apikey: "sb_publishable_test_key", origin: "https://createagency-io.github.io" },
    }));
    assertEquals(ok.status, 200);
    assertEquals(ok.headers.get("access-control-allow-origin"), "https://createagency-io.github.io");
    assertEquals((await ok.json()).categories.length, 3);

    const preflight = await fn.fetch(new Request(url, { method: "OPTIONS", headers: { origin: "https://evil.example" } }));
    assertEquals(preflight.status, 204);
    assertEquals(preflight.headers.get("access-control-allow-origin"), null);
  }));
