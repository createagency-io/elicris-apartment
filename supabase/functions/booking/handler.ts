// Public booking API (Phase 2). Business rules live in the database
// (schema `app`); this layer validates input, rate-limits and shapes JSON.
//
//   GET  /booking/availability?checkIn=YYYY-MM-DD&checkOut=YYYY-MM-DD&guests=2
//   POST /booking/holds     { category, checkIn, checkOut, guests, fullName, email, phone, specialRequests? }
//   POST /booking/view      { reference, token }
//   POST /booking/release   { reference, token }
//
// The secret `token` (from the customer's private link) is only ever sent
// in request bodies, never in URLs, so it doesn't end up in access logs.
import { ApiError, clientKey, json, toResponse } from "../_shared/http.ts";
import { availabilityQuery, bookingAccessBody, createHoldBody, describeIssues } from "../_shared/validation.ts";
import type { z } from "zod";

/** Tagged-template SQL runner (ctx.postgresAdmin.query in production). */
export type Sql = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<Record<string, unknown>[]>;

type Limits = Record<"availability" | "holds" | "view" | "release", [max: number, windowSeconds: number]>;
const DEFAULT_LIMITS: Limits = {
  availability: [120, 600],
  holds: [10, 600],
  view: [60, 600],
  release: [20, 600],
};

const kobo = (v: unknown) => Number(v);

async function parseJson<T extends z.ZodTypeAny>(req: Request, schema: T): Promise<z.infer<T>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ApiError(400, "invalid_json", "Send a JSON body");
  }
  const r = schema.safeParse(body);
  if (!r.success) throw new ApiError(400, "invalid_input", describeIssues(r.error));
  return r.data;
}

export function createBookingHandler(sql: Sql, options: { limits?: Partial<Limits> } = {}) {
  const limits = { ...DEFAULT_LIMITS, ...options.limits };

  async function rateLimit(req: Request, bucket: keyof Limits) {
    const [max, windowSeconds] = limits[bucket];
    const key = `${bucket}:${await clientKey(req)}`;
    const [row] = await sql`select app.hit_rate_limit(${key}, ${max}, ${windowSeconds}) as allowed`;
    if (!row?.allowed) throw new ApiError(429, "rate_limited", "Too many requests. Please wait a few minutes.");
  }

  async function availability(req: Request) {
    await rateLimit(req, "availability");
    const params = Object.fromEntries(new URL(req.url).searchParams);
    const r = availabilityQuery.safeParse(params);
    if (!r.success) throw new ApiError(400, "invalid_input", describeIssues(r.error));
    const { checkIn, checkOut, guests } = r.data;
    const rows = await sql`select * from app.availability(${checkIn}::date, ${checkOut}::date, ${guests})`;
    return json({
      checkIn,
      checkOut,
      guests,
      nights: rows[0]?.nights ?? null,
      categories: rows.map((c) => ({
        slug: c.slug,
        name: c.name,
        description: c.description,
        nightlyRateKobo: kobo(c.nightly_rate_kobo),
        totalKobo: kobo(c.total_kobo),
        maxGuests: c.max_guests,
        bedrooms: c.bedrooms,
        amenities: c.amenities,
        images: c.images,
        detailsVerified: c.data_verified,
        available: Number(c.units_available) > 0 && Boolean(c.fits_guests),
        unitsAvailable: c.units_available,
        fitsGuests: c.fits_guests,
      })),
    });
  }

  async function createHold(req: Request) {
    await rateLimit(req, "holds");
    const b = await parseJson(req, createHoldBody);
    const [row] = await sql`
      select * from app.create_booking_hold(
        ${b.category}, ${b.checkIn}::date, ${b.checkOut}::date, ${b.guests},
        ${b.fullName}, ${b.email}, ${b.phone}, ${b.specialRequests ?? null})`;
    return json(
      {
        reference: row.reference,
        // Shown once. The site keeps it in the customer's private link.
        accessToken: row.access_token,
        totalKobo: kobo(row.total_kobo),
        nights: row.nights,
        holdExpiresAt: row.hold_expires_at,
      },
      201,
    );
  }

  async function view(req: Request) {
    await rateLimit(req, "view");
    const { reference, token } = await parseJson(req, bookingAccessBody);
    const [row] = await sql`select app.customer_booking_view(${reference}, ${token}) as booking`;
    return json(row.booking as Record<string, unknown>);
  }

  async function release(req: Request) {
    await rateLimit(req, "release");
    const { reference, token } = await parseJson(req, bookingAccessBody);
    await sql`select app.release_hold(${reference}, ${token})`;
    return new Response(null, { status: 204 });
  }

  return async function handle(req: Request): Promise<Response> {
    const route = new URL(req.url).pathname.replace(/^.*\/booking\/?/, "").replace(/\/$/, "");
    try {
      if (req.method === "GET" && route === "availability") return await availability(req);
      if (req.method === "POST" && route === "holds") return await createHold(req);
      if (req.method === "POST" && route === "view") return await view(req);
      if (req.method === "POST" && route === "release") return await release(req);
      throw new ApiError(404, "not_found", "Unknown endpoint");
    } catch (err) {
      return toResponse(err, `booking/${route}`);
    }
  };
}
