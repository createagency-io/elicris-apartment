// HTTP helpers shared by the Edge Functions: JSON responses, CORS and
// mapping database errors to safe, friendly API errors.

export type Json = Record<string, unknown> | unknown[];

/** Origins allowed to call the API from a browser (comma-separated env var). */
export function allowedOrigins(): string[] {
  return (Deno.env.get("ALLOWED_ORIGINS") ?? "")
    .split(",")
    .map((o) => o.trim().replace(/\/$/, ""))
    .filter(Boolean);
}

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const allowed = allowedOrigins();
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "apikey, authorization, content-type, x-client-info",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (origin && allowed.includes(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

export function json(body: Json, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra },
  });
}

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export const apiError = (e: ApiError) => json({ error: { code: e.code, message: e.message } }, e.status);

/**
 * Database business errors (SQLSTATE ELxxx, raised in the migrations) carry
 * messages written for customers, so they are passed through. Anything
 * else is logged and replaced with a generic message.
 */
const DB_ERRORS: Record<string, [number, string]> = {
  EL001: [400, "invalid_dates"],
  EL002: [400, "too_many_guests"],
  EL003: [409, "not_available"],
  EL004: [404, "unknown_apartment"],
  EL005: [409, "invalid_state"],
  EL006: [404, "not_found"],
  EL007: [400, "payment_mismatch"],
  EL008: [403, "forbidden"],
  EL009: [410, "hold_expired"],
  EL010: [400, "invalid_input"],
};

export function toResponse(err: unknown, context: string): Response {
  if (err instanceof ApiError) return apiError(err);
  const e = err as { code?: string; message?: string; status?: number };
  const mapped = e?.code ? DB_ERRORS[e.code] : undefined;
  if (mapped) {
    return json({ error: { code: mapped[1], message: e.message ?? "Request failed" } }, mapped[0]);
  }
  if (e?.code === "22007" || e?.code === "22008") {
    return json({ error: { code: "invalid_dates", message: "Dates must be in YYYY-MM-DD format" } }, 400);
  }
  if (e?.status === 503) {
    return json({ error: { code: "busy", message: "We're a little busy. Please try again in a moment." } }, 503, {
      "Retry-After": "5",
    });
  }
  console.error(`[${context}]`, e?.code, e?.message);
  return json({ error: { code: "server_error", message: "Something went wrong. Please try again." } }, 500);
}

/** Visitor key for rate limiting: a hash of the client IP (no raw IPs stored). */
export async function clientKey(req: Request): Promise<string> {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() ||
    req.headers.get("x-real-ip") || "unknown";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`elicris:${ip}`));
  return Array.from(new Uint8Array(digest).slice(0, 12), (b) => b.toString(16).padStart(2, "0")).join("");
}
