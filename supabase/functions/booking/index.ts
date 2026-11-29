// Entry point for the `booking` Edge Function.
//
// • Requires the project's publishable key in the `apikey` header (the
//   website sends it), so only our own site can call the API.
// • Uses a direct Postgres connection (SUPABASE_DB_URL, provided by
//   Supabase) to call the booking functions in schema `app`.
// • CORS is handled here (not by withSupabase) so that browser preflight
//   requests, which carry no apikey, are answered for allowed origins only.
//
// Environment: ALLOWED_ORIGINS="https://createagency-io.github.io,https://<custom-domain>"
import "@supabase/functions-js/edge-runtime.d.ts";
import "pg";
import { pipeline } from "@supabase/middleware";
import { withSupabase } from "@supabase/server";
import { withPostgresAdminClient } from "@supabase/server/middleware/postgres-admin";
import { corsHeaders } from "../_shared/http.ts";
import { createBookingHandler, type Sql } from "./handler.ts";

const api = pipeline(
  [withSupabase({ auth: "publishable", cors: "disabled" }), withPostgresAdminClient()],
  (req, ctx) => {
    const sql: Sql = (strings, ...values) => ctx.postgresAdmin.query(strings, ...values) as ReturnType<Sql>;
    return createBookingHandler(sql)(req);
  },
);

export default {
  async fetch(req: Request): Promise<Response> {
    const cors = corsHeaders(req);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const res = await api(req);
    const headers = new Headers(res.headers);
    for (const [k, v] of Object.entries(cors)) headers.set(k, v);
    return new Response(res.body, { status: res.status, headers });
  },
};
